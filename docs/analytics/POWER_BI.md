# PetalPal ops dashboard in Power BI

An internal dashboard of **aggregate** operations metrics: daily activity, Claude cost by model,
other AI calls, and background-job success. It never contains user ids, emails, names or anything
a user wrote. Days are **UTC** calendar days (see [time.md](../../time.md), "Ops-metrics day").

| Step | Who | Command / place | Output |
|---|---|---|---|
| 1. Export aggregates | Owner, with the database URL | `node scripts/export-ops-metrics.mjs` | `output/ops-metrics/*.csv` |
| 1b. Check the export | Anyone | `python3 scripts/ops-metrics/data_checks.py` | PASS / FAIL / INFO per check |
| 1c. Same checks in Excel | Anyone with Excel | Power Query: `scripts/ops-metrics/powerquery/*.pq` | `DataChecks` sheet |
| 1d. Alert on FAIL | Anyone with Microsoft 365 | `data_checks.py --xlsx` + Power Automate cloud flow | Email listing the FAIL checks |
| 2. Shape for Power BI (pandas) | Anyone | `python3 scripts/ops-metrics/prepare_powerbi.py` | `output/powerbi/*.csv` |
| 3. Build the report | Anyone with Power BI | Power BI Desktop (Windows) or Power BI service | `.pbix` / published report |

`output/` is git-ignored; never commit exported CSVs.

The same export also feeds a monthly AI cost report with budget and invoice checks, and a read-only
LangChain ops agent: see [COST_REPORT_AND_OPS_AGENT.md](COST_REPORT_AND_OPS_AGENT.md).

## 1. Export (read-only)

Exporting production data needs the owner's explicit approval each time (WARNING.md §6). The script
opens a `READ ONLY` transaction, runs `GROUP BY day` queries and writes four CSVs:

| File | Columns |
|---|---|
| `daily_activity.csv` | date, newUsers, events, activeUsers, flowers |
| `ai_gateway_daily.csv` | date, action, provider, model, calls, inputTokens, outputTokens, estCostUsd |
| `ai_calls_daily.csv` | date, task, provider, calls, failures, avgLatencyMs, inputTokens, outputTokens |
| `ai_jobs_daily.csv` | date, jobType, status, jobs, avgAttempts |
| `ai_reservations_daily.csv` | date, action, provider, calls, users — every AI call reserved by the cost gate (`AI_COST_RESERVED`), Workers AI included. Claude calls also appear in `ai_gateway_daily.csv` with tokens and cost; Workers AI has call counts only |
| `ops_totals.csv` | metric, value — lifetime users, users with Events, Events, Flowers, and owners with an Event in the 7 / 30 days before the export ran, and `anthropicKeyRejected24h` (tarot attempts plus Weekly/Monthly jobs rejected with `AI_GATEWAY_PROVIDER_AUTH_FAILED` in the 24 h before the export; above 0 means replace `ANTHROPIC_API_KEY` on Render) |
| `ai_job_failures_daily.csv` | date, jobType, code, jobs — FAILED jobs by the allowlisted code stored in `lastError`; jobs that failed before codes were stored read `UNRECORDED`. Load it directly in Power BI; the pandas step does not reshape it |

`estCostUsd` = tokens × the reviewed rates in `lib/ai-gateway-config.js` (cache tokens counted as input).
It estimates provider cost; the cost gate's reserved liability (`AI_GATEWAY_USD_RESERVED`) is higher by design.

In your own terminal (not through chat), from the repository root:

```bash
read -rs DATABASE_URL && export DATABASE_URL
node scripts/export-ops-metrics.mjs
unset DATABASE_URL
```

## 1b. Check the export before shaping

```bash
output/.venv-ops/bin/python scripts/ops-metrics/data_checks.py --in output/ops-metrics
```

Prints one row per check on `daily_activity.csv`, `ai_jobs_daily.csv` and `ai_job_failures_daily.csv`
and exits 1 when any check FAILs; investigate those rows before refreshing the dashboard.

| Check | Status when rows are flagged |
|---|---|
| A date or count that will not convert (e.g. `jobs=two`) | FAIL |
| A negative count | FAIL |
| Two rows for one key (date; date + jobType + status; date + jobType + code) | FAIL |
| More active users than Events on a day (each active user wrote at least one Event) | FAIL |
| FAILED jobs in `ai_jobs_daily.csv` not equal to the sum of their codes in `ai_job_failures_daily.csv` for a day and jobType | FAIL |
| A UTC day between the first and last with no activity row (step 2 fills it with 0) | INFO |
| Failures stored before codes existed (`UNRECORDED`) | INFO |

Both job files group `AIJob` rows by the UTC day of `createdAt`, so the reconciliation is exact when
both come from one export run. `--demo --out output/ops-demo-raw` writes 14 days of **synthetic** CSVs
with one planted fault per FAIL check plus a missing day, then checks them.
Tests: `output/.venv-ops/bin/python -m unittest scripts/ops-metrics/test_data_checks.py`.

## 1c. The same checks in Power Query (Excel)

`scripts/ops-metrics/powerquery/` holds the step 1b checks written in Power Query M, for anyone who
works in Excel or Power BI rather than Python. Same checks, same wording, same PASS / FAIL / INFO.

| Query | Kind | What it does |
|---|---|---|
| `FolderPath` | Parameter (text) | Folder holding the export CSVs |
| `ReadOpsCsv` | Function | Reads one CSV as trimmed text, then returns the typed rows, or with `rejected = true` the rows whose date or count will not convert |
| `Failures` | Table | `ai_job_failures_daily.csv` typed, codes upper-cased, blank code → `UNRECORDED` |
| `DataChecks` | Table | One row per check; load it to a sheet |

In Excel: Data → Get Data (Power Query) → Blank query, paste each `.pq` file into its own query with
the name above (create `FolderPath` first, then set its value under Manage parameters), and load
`DataChecks` to a sheet. Excel asks once per CSV for file access.

![Power Query DataChecks on synthetic demo data](images/power-query-data-checks-demo.png)

*Synthetic demo data from `data_checks.py --demo`, not real figures.* On those CSVs the sheet matches
`run_checks()` cell for cell (13 rows, checked on 2026-12-10 in Excel for Mac).

Two limits of Excel for Mac shaped the code: a path read from a worksheet cell needs a data gateway, so
the folder is a parameter; and a step that holds a list of records, or a record of tables, fails, so each
check is its own step and `ReadOpsCsv` returns a table.

## 1d. Email an alert when a check FAILs (Power Automate)

`--xlsx` writes the step 1b results as an Excel table named `DataChecks` (columns check, table,
rowsFlagged, status, example, dataset), because the Excel Online connector reads tables, not sheets:

```bash
output/.venv-ops/bin/python scripts/ops-metrics/data_checks.py --in output/ops-metrics --xlsx output/ops-metrics/DataChecks.xlsx
```

Put the file in a OneDrive for Business folder. A scheduled cloud flow reads it and emails the owner
only when something FAILs, so nobody refreshes the dashboard on top of bad rows:

| Step | Action | Setting |
|---|---|---|
| Trigger | Schedule: Recurrence | Every Monday 09:00, Pacific Time (British Columbia) |
| Read | Excel Online (Business): List rows present in a table | OneDrive for Business → the folder → `DataChecks.xlsx`, table `DataChecks` |
| Keep FAILs | Data Operation: Filter array | From `body('List_rows_present_in_a_table')?['value']`, query `@equals(item()?['status'], 'FAIL')` |
| Format | Data Operation: Create HTML table | From `body('Filter_array')`; custom columns Check, Table, Rows flagged, Example from `item()?['check']` and so on |
| Decide | Condition | `length(body('Filter_array'))` is greater than 0 |
| Alert (True) | Office 365 Outlook: Send an email (V2) | To the owner; subject `PetalPal ops checks: <count> FAIL - hold the Power BI refresh`; body = the HTML table. False branch: nothing |

![Power Automate flow run on synthetic demo data](images/power-automate-flow-run.png)

*Test run on 2026-12-10 against the synthetic `--demo` workbook, not real figures:* Filter array kept
5 of 13 rows, the same 5 FAIL checks `run_checks()` reports, and the Send an email step succeeded. The flow lives
in a Microsoft 365 tenant and is not exported to this repository; the table above is enough to rebuild it.
Upload only the results table, never the raw export CSVs.

## 2. Shape with pandas

```bash
python3 -m venv output/.venv-ops && output/.venv-ops/bin/pip install -r scripts/ops-metrics/requirements.txt
output/.venv-ops/bin/python scripts/ops-metrics/prepare_powerbi.py
```

Writes `PetalPal_Ops.xlsx` (one sheet per table, for the Power BI service) and CSVs of `Calendar`, `DailySummary` (gap days filled with 0, 7-day averages, job success rate,
cost per active user), `AiCostByModel`, `AiCalls` and `AiJobs`. `--demo --out output/powerbi-demo`
writes 60 days of **synthetic** practice data with the same columns; never quote demo figures.
Tests: `output/.venv-ops/bin/python -m unittest scripts/ops-metrics/test_prepare_powerbi.py`.

## 3. Build the report

Power BI Desktop runs only on Windows. On a Mac, use the Power BI service at app.powerbi.com with a
work or school Microsoft account (Create → Excel → upload `PetalPal_Ops.xlsx` and select every sheet), or a Windows machine.

1. Load all five CSVs. Set `date` to type **Date** in every table.
2. Model: `Calendar[date]` one-to-many to `date` in `DailySummary`, `AiCostByModel`, `AiCalls`, `AiJobs`.
   Mark `Calendar` as the date table.
3. Measures (on `DailySummary` unless noted):

```DAX
Total AI Cost (USD) = SUM ( DailySummary[aiCostUsd] )
Events = SUM ( DailySummary[events] )
Avg Daily Active Users = AVERAGE ( DailySummary[activeUsers] )
Job Success Rate = DIVIDE ( SUM ( DailySummary[jobsSucceeded] ), SUM ( DailySummary[jobsSucceeded] ) + SUM ( DailySummary[jobsFailed] ) )
Cost per Active User-Day = DIVIDE ( [Total AI Cost (USD)], SUM ( DailySummary[activeUsers] ) )
Claude Cost by Model = SUM ( AiCostByModel[estCostUsd] )
```

4. One page, top to bottom:
   - Cards: Total AI Cost, Events, Avg Daily Active Users, Job Success Rate.
   - Line chart: `Calendar[date]` × Events, with `events7dAvg`.
   - Line chart: `Calendar[date]` × `aiCost7dAvg`.
   - Stacked bar: `Calendar[monthName]` × Claude Cost by Model, legend `AiCostByModel[model]`.
   - Table: `AiJobs` jobType × status × jobs.
   - Slicer: `Calendar[monthName]`.

Refresh: rerun steps 1–2, then replace the CSVs (service) or Refresh (Desktop).

## API latency

In production the backend writes one line per API request:
`{"msg":"http_request","method":"POST","route":"/events","status":201,"ms":84}`
(route pattern only, no ids or URL; `REQUEST_TIMING_LOG=0` turns it off, `=1` turns it on elsewhere).
Search the Render logs for `http_request`, save the results to a file, then run
`node scripts/latency-summary.mjs < render-logs.txt` for count, p50 and p95 per route.
