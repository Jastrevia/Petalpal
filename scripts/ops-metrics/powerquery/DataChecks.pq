// DataChecks: one row per check on the raw export, the same checks and wording as run_checks() in
// scripts/ops-metrics/data_checks.py. Status FAIL = data to investigate before refreshing the dashboard.
let
    ActivitySource = Csv.Document(File.Contents(FolderPath & "/daily_activity.csv"), [Delimiter = ",", Encoding = 65001, QuoteStyle = QuoteStyle.Csv]),
    JobsSource = Csv.Document(File.Contents(FolderPath & "/ai_jobs_daily.csv"), [Delimiter = ",", Encoding = 65001, QuoteStyle = QuoteStyle.Csv]),
    FailuresSource = Csv.Document(File.Contents(FolderPath & "/ai_job_failures_daily.csv"), [Delimiter = ",", Encoding = 65001, QuoteStyle = QuoteStyle.Csv]),
    ActivityCounts = {"newUsers", "events", "activeUsers", "flowers"},
    Activity = ReadOpsCsv(ActivitySource, ActivityCounts),
    Jobs = ReadOpsCsv(JobsSource, {"jobs"}),
    ActivityBad = ReadOpsCsv(ActivitySource, ActivityCounts, true),
    JobsBad = ReadOpsCsv(JobsSource, {"jobs"}, true),
    FailuresBad = ReadOpsCsv(FailuresSource, {"jobs"}, true),
    // Failures = the Failures query (cleaned codes), referenced by name.

    Show = (value) as text =>
        if value = null then ""
        else if Value.Is(value, type date) then Date.ToText(value, [Format = "yyyy-MM-dd", Culture = "en-US"])
        else if Value.Is(value, type number) then Number.ToText(value, null, "en-US")
        else Text.From(value),
    // The first flagged row, sorted by date (or by every column when there is no date first), as "column=value, ...".
    Example = (flagged as table, columns as list) as text =>
        if Table.IsEmpty(flagged) then ""
        else
            let
                SortBy = if columns{0} = "date" then {columns{0}} else columns,
                First = Table.First(Table.Sort(flagged, List.Transform(SortBy, (column) => {column, Order.Ascending})))
            in
                Text.Combine(List.Transform(columns, (column) => column & "=" & Show(Record.Field(First, column))), ", "),
    // Parameter names differ from the field names: inside a record literal a field name hides an outer one.
    Check = (name as text, file as text, flagged as table, columns as list, optional statusIfFlagged as text) as record =>
        [check = name, table = file, rowsFlagged = Table.RowCount(flagged),
         status = if Table.IsEmpty(flagged) then "PASS" else (statusIfFlagged ?? "FAIL"),
         example = Example(flagged, columns)],

    // Rows where any count column is below zero.
    NegativeRows = (good as table, counts as list) as table =>
        Table.SelectRows(good, (row) => List.AnyTrue(List.Transform(counts, (column) =>
            let v = Record.Field(row, column) in v <> null and v < 0))),
    // Every row whose key appears more than once.
    DuplicateRows = (good as table, keys as list) as table =>
        let
            Groups = Table.Group(good, keys, {{"rows", each _, type table}}),
            Repeated = Table.SelectRows(Groups, each Table.RowCount([rows]) > 1)
        in
            if Table.IsEmpty(Repeated) then Table.FirstN(good, 0) else Table.Combine(Repeated[rows]),

    // One step per check: Excel for Mac will not evaluate a step that holds a list of records.
    ActivityNotConverting = Check("Values that are not a date or a number", "daily_activity.csv", ActivityBad, Table.ColumnNames(ActivityBad)),
    JobsNotConverting = Check("Values that are not a date or a number", "ai_jobs_daily.csv", JobsBad, Table.ColumnNames(JobsBad)),
    FailuresNotConverting = Check("Values that are not a date or a number", "ai_job_failures_daily.csv", FailuresBad, Table.ColumnNames(FailuresBad)),
    ActivityNegative = Check("Negative counts", "daily_activity.csv", NegativeRows(Activity, ActivityCounts), {"date"} & ActivityCounts),
    JobsNegative = Check("Negative counts", "ai_jobs_daily.csv", NegativeRows(Jobs, {"jobs"}), {"date", "jobType", "status", "jobs"}),
    FailuresNegative = Check("Negative counts", "ai_job_failures_daily.csv", NegativeRows(Failures, {"jobs"}), {"date", "jobType", "code", "jobs"}),
    ActivityDuplicates = Check("Duplicate rows for one key", "daily_activity.csv", DuplicateRows(Activity, {"date"}), {"date"}),
    JobsDuplicates = Check("Duplicate rows for one key", "ai_jobs_daily.csv", DuplicateRows(Jobs, {"date", "jobType", "status"}), {"date", "jobType", "status"}),
    FailuresDuplicates = Check("Duplicate rows for one key", "ai_job_failures_daily.csv", DuplicateRows(Failures, {"date", "jobType", "code"}), {"date", "jobType", "code"}),

    TooManyActive = Check("More active users than Events on a day", "daily_activity.csv",
        Table.SelectRows(Activity, each [events] <> null and [activeUsers] <> null and [events] < [activeUsers]),
        {"date", "events", "activeUsers"}),

    // Every FAILED job is counted once in ai_jobs_daily and once, under its code, in ai_job_failures_daily.
    FailedJobs = Table.Group(Table.SelectRows(Jobs, each [status] = "FAILED"), {"date", "jobType"},
        {{"failedJobs", each List.Sum([jobs]) ?? 0, type number}}),
    CodedJobs = Table.Group(Failures, {"date", "jobType"},
        {{"codedJobs", each List.Sum([jobs]) ?? 0, type number}}),
    Keys = Table.Distinct(Table.Combine({Table.SelectColumns(FailedJobs, {"date", "jobType"}), Table.SelectColumns(CodedJobs, {"date", "jobType"})})),
    WithFailed = Table.Join(Keys, {"date", "jobType"}, Table.RenameColumns(FailedJobs, {{"date", "fDate"}, {"jobType", "fType"}}), {"fDate", "fType"}, JoinKind.LeftOuter),
    WithBoth = Table.Join(WithFailed, {"date", "jobType"}, Table.RenameColumns(CodedJobs, {{"date", "cDate"}, {"jobType", "cType"}}), {"cDate", "cType"}, JoinKind.LeftOuter),
    Compared = Table.TransformColumns(WithBoth, {{"failedJobs", each _ ?? 0, type number}, {"codedJobs", each _ ?? 0, type number}}),
    Mismatch = Check("Failed jobs not matching the failures by code", "ai_jobs_daily.csv + ai_job_failures_daily.csv",
        Table.SelectRows(Compared, each [failedJobs] <> [codedJobs]), {"date", "jobType", "failedJobs", "codedJobs"}),

    // Informational: days with no row at all (Power BI fills them with 0) and failures stored before codes existed.
    ActivityDays = List.RemoveNulls(Activity[date]),
    AllDays = if List.IsEmpty(ActivityDays) then {}
        else List.Dates(List.Min(ActivityDays), Duration.Days(List.Max(ActivityDays) - List.Min(ActivityDays)) + 1, #duration(1, 0, 0, 0)),
    MissingDays = Table.FromColumns({List.Difference(AllDays, ActivityDays)}, type table [date = date]),
    NoActivity = Check("Days with no activity row", "daily_activity.csv", MissingDays, {"date"}, "INFO"),
    Unrecorded = Check("Failures with no stored code", "ai_job_failures_daily.csv",
        Table.SelectRows(Failures, each [code] = "UNRECORDED"), {"date", "jobType", "jobs"}, "INFO"),

    Report = Table.FromRecords({
            ActivityNotConverting, JobsNotConverting, FailuresNotConverting,
            ActivityNegative, JobsNegative, FailuresNegative,
            ActivityDuplicates, JobsDuplicates, FailuresDuplicates,
            TooManyActive, Mismatch, NoActivity, Unrecorded},
        type table [check = text, table = text, rowsFlagged = Int64.Type, status = text, example = text])
in
    Report
