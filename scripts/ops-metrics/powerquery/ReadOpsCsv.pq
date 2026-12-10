// ReadOpsCsv(source, counts, optional rejected) -> the typed rows, or with rejected = true the rows whose
// date or count will not convert. source = one export CSV as Csv.Document returns it. A table, not a record
// of two tables: Excel for Mac loses a record's fields when it passes one between parts of a query. Mirrors load() in scripts/ops-metrics/data_checks.py:
// every value is trimmed text first, so a bad value is a finding, not a load error.
(source as table, counts as list, optional rejected as logical) as table =>
let
    Promoted = Table.PromoteHeaders(source, [PromoteAllScalars = true]),
    Trimmed = Table.TransformColumns(Promoted, {}, each if _ = null then "" else Text.Trim(Text.From(_))),
    ToDate = (text as text) => if text = "" then null else Date.FromText(text, [Format = "yyyy-MM-dd", Culture = "en-US"]),
    ToNumber = (text as text) => if text = "" then null else Number.FromText(text, "en-US"),
    IsBad = (row as record) as logical =>
        (try ToDate(row[date]))[HasError]
        or List.AnyTrue(List.Transform(counts, (column) => (try ToNumber(Record.Field(row, column)))[HasError])),
    Rejected = Table.SelectRows(Trimmed, each IsBad(_)),
    Kept = Table.SelectRows(Trimmed, each not IsBad(_)),
    Typed = Table.TransformColumns(
        Kept,
        {{"date", ToDate, type nullable date}} & List.Transform(counts, (column) => {column, ToNumber, type nullable number}))
in
    if rejected = true then Rejected else Typed
