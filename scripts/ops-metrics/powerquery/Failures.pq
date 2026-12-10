// Failures: ai_job_failures_daily.csv, typed and cleaned for Power BI.
// Codes are upper-cased; a blank code reads UNRECORDED, the export's word for failures stored before codes existed.
let
    Good = ReadOpsCsv(
        Csv.Document(File.Contents(FolderPath & "/ai_job_failures_daily.csv"), [Delimiter = ",", Encoding = 65001, QuoteStyle = QuoteStyle.Csv]),
        {"jobs"}),
    Coded = Table.TransformColumns(Good, {{"code", each if _ = "" then "UNRECORDED" else Text.Upper(_), type text}}),
    Typed = Table.TransformColumnTypes(Coded, {{"jobType", type text}})
in
    Typed
