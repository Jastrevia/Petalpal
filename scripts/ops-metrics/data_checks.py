"""Data checks on the raw ops-metrics export, before it reaches Power BI (docs/analytics/POWER_BI.md).

The same checks run in Excel through Power Query (scripts/ops-metrics/powerquery/); this pandas
version is the tested reference, so both must report the same rows flagged on the same folder.

Input:  daily_activity.csv, ai_jobs_daily.csv and ai_job_failures_daily.csv from
        scripts/export-ops-metrics.mjs (UTC calendar days, aggregates only).
Output: one row per check: check, table, rowsFlagged, status (PASS / FAIL / INFO), example.
        --xlsx also writes them as an Excel table named DataChecks, which the Power Automate flow
        reads from OneDrive to send the alert (docs/analytics/POWER_BI.md, step 1d).

Usage:
  python3 scripts/ops-metrics/data_checks.py --in output/ops-metrics
  python3 scripts/ops-metrics/data_checks.py --demo --out output/ops-demo-raw   # synthetic CSVs with planted defects
  python3 scripts/ops-metrics/data_checks.py --in output/ops-metrics --xlsx output/ops-metrics/DataChecks.xlsx
"""
import argparse
from pathlib import Path

import pandas as pd

FILES = {
    "activity": ("daily_activity.csv", ["newUsers", "events", "activeUsers", "flowers"]),
    "jobs": ("ai_jobs_daily.csv", ["jobs"]),
    "failures": ("ai_job_failures_daily.csv", ["jobs"]),
}
KEYS = {"activity": ["date"], "jobs": ["date", "jobType", "status"], "failures": ["date", "jobType", "code"]}


def load(folder):
    """Read every column as text, then convert: a value that will not convert is a finding, not a crash."""
    tables, bad = {}, {}
    for key, (name, counts) in FILES.items():
        frame = pd.read_csv(Path(folder) / name, dtype=str, keep_default_na=False)
        for column in frame.columns:
            frame[column] = frame[column].str.strip()
        converted = {"date": pd.to_datetime(frame["date"], format="%Y-%m-%d", errors="coerce")}
        for column in counts:
            converted[column] = pd.to_numeric(frame[column], errors="coerce")
        broken = pd.concat([value.isna() & (frame[column] != "") for column, value in converted.items()], axis=1).any(axis=1)
        bad[key] = frame[broken]
        for column, value in converted.items():
            frame[column] = value
        frame = frame[~broken].copy()
        if key == "failures":
            frame["code"] = frame["code"].str.upper().replace("", "UNRECORDED")
        tables[key] = frame
    return tables, bad


def show(value):
    if isinstance(value, pd.Timestamp):
        return value.strftime("%Y-%m-%d")
    if isinstance(value, float) and value.is_integer():
        return str(int(value))
    return str(value)


def example(frame, columns):
    """The first flagged row, sorted by its key, so pandas and Power Query print the same example."""
    if frame.empty:
        return ""
    row = frame.sort_values(columns[: 1 if columns[0] == "date" else len(columns)], kind="stable").iloc[0]
    return ", ".join(f"{column}={show(row[column])}" for column in columns)


def run_checks(tables, bad):
    rows = []

    def add(check, table, flagged, columns, status_if_flagged="FAIL"):
        rows.append({"check": check, "table": table, "rowsFlagged": len(flagged),
                     "status": status_if_flagged if len(flagged) else "PASS", "example": example(flagged, columns)})

    for key, (name, counts) in FILES.items():
        add("Values that are not a date or a number", name, bad[key], list(bad[key].columns))
    for key, (name, counts) in FILES.items():
        frame = tables[key]
        add("Negative counts", name, frame[(frame[counts] < 0).any(axis=1)], KEYS[key] + counts)
    for key, (name, _) in FILES.items():
        frame = tables[key]
        add("Duplicate rows for one key", name, frame[frame.duplicated(KEYS[key], keep=False)], KEYS[key])

    activity = tables["activity"]
    add("More active users than Events on a day", FILES["activity"][0],
        activity[activity["events"] < activity["activeUsers"]], ["date", "events", "activeUsers"])

    # Every FAILED job is counted once in ai_jobs_daily and once, under its code, in ai_job_failures_daily.
    jobs = tables["jobs"]
    failed = jobs[jobs["status"] == "FAILED"].groupby(["date", "jobType"])["jobs"].sum().rename("failedJobs")
    coded = tables["failures"].groupby(["date", "jobType"])["jobs"].sum().rename("codedJobs")
    both = pd.concat([failed, coded], axis=1).fillna(0).reset_index()
    add("Failed jobs not matching the failures by code", "ai_jobs_daily.csv + ai_job_failures_daily.csv",
        both[both["failedJobs"] != both["codedJobs"]], ["date", "jobType", "failedJobs", "codedJobs"])

    # Informational: days with no row at all (Power BI fills them with 0) and failures stored before codes existed.
    days = pd.date_range(activity["date"].min(), activity["date"].max(), freq="D") if not activity.empty else []
    missing = pd.DataFrame({"date": sorted(set(days) - set(activity["date"]))})
    add("Days with no activity row", FILES["activity"][0], missing, ["date"], "INFO")
    failures = tables["failures"]
    add("Failures with no stored code", FILES["failures"][0], failures[failures["code"] == "UNRECORDED"],
        ["date", "jobType", "jobs"], "INFO")
    return pd.DataFrame(rows)


def write_xlsx(report, path, dataset):
    """The report as an Excel table named DataChecks (Power Automate's Excel connector reads tables only).

    dataset labels the source ("export" or "SYNTHETIC demo") so an alert never passes demo rows off as real.
    """
    from openpyxl import Workbook
    from openpyxl.utils import get_column_letter
    from openpyxl.worksheet.table import Table, TableStyleInfo

    frame = report.assign(dataset=dataset)
    workbook = Workbook()
    sheet = workbook.active
    sheet.title = "DataChecks"
    sheet.append(list(frame.columns))
    for row in frame.itertuples(index=False):
        sheet.append([int(value) if column == "rowsFlagged" else str(value) for column, value in zip(frame.columns, row)])
    table = Table(displayName="DataChecks", ref=f"A1:{get_column_letter(frame.shape[1])}{len(frame) + 1}")
    table.tableStyleInfo = TableStyleInfo(name="TableStyleMedium2", showRowStripes=True)
    sheet.add_table(table)
    for index, column in enumerate(frame.columns, start=1):
        width = max(len(str(column)), *(len(str(value)) for value in frame[column]))
        sheet.column_dimensions[get_column_letter(index)].width = min(width + 2, 90)
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    workbook.save(path)
    return path


def demo_raw(out, defects=True):
    """Synthetic raw CSVs shaped like the export. With defects=True, one planted fault per FAIL check."""
    days = pd.date_range("2026-11-01", periods=14, freq="D").strftime("%Y-%m-%d").tolist()
    activity = [[day, 1, 10 + i, 5 + i % 3, 8] for i, day in enumerate(days)]
    jobs, failures = [], []
    for i, day in enumerate(days):
        failed = i % 3
        jobs += [[day, "EMBEDDING_GENERATION", "SUCCEEDED", 20 + i, 1.05], [day, "EMBEDDING_GENERATION", "FAILED", failed, 3.0]]
        if failed:
            failures.append([day, "EMBEDDING_GENERATION", "PROVIDER_TIMEOUT" if i % 2 else "UNRECORDED", failed])
    if defects:
        del activity[5]                                   # INFO: a day with no activity row
        activity[2][3] = activity[2][2] + 4               # FAIL: more active users than Events
        activity.append(list(activity[8]))                # FAIL: duplicate activity day
        jobs[2][3] = -2                                   # FAIL: negative count (a SUCCEEDED row)
        failures[0][3] += 1                               # FAIL: failures by code no longer match FAILED jobs
        failures.append([days[9], "EMBEDDING_GENERATION", "SCHEMA_INVALID", "two"])  # FAIL: not a number
    out = Path(out)
    out.mkdir(parents=True, exist_ok=True)
    pd.DataFrame(activity, columns=["date", "newUsers", "events", "activeUsers", "flowers"]).to_csv(out / FILES["activity"][0], index=False)
    pd.DataFrame(jobs, columns=["date", "jobType", "status", "jobs", "avgAttempts"]).to_csv(out / FILES["jobs"][0], index=False)
    pd.DataFrame(failures, columns=["date", "jobType", "code", "jobs"]).to_csv(out / FILES["failures"][0], index=False)
    return out


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--in", dest="source", default="output/ops-metrics")
    parser.add_argument("--demo", action="store_true", help="write synthetic CSVs with planted defects to --out and check them")
    parser.add_argument("--out", default="output/ops-demo-raw")
    parser.add_argument("--xlsx", help="also write the report as an Excel table named DataChecks to this path")
    args = parser.parse_args()
    folder = demo_raw(args.out) if args.demo else args.source
    report = run_checks(*load(folder))
    with pd.option_context("display.max_colwidth", 70, "display.width", 200):
        print(report.to_string(index=False))
    if args.xlsx:
        print(f"Wrote {write_xlsx(report, args.xlsx, 'SYNTHETIC demo' if args.demo else 'export')}")
    if args.demo:
        print(f"Checked SYNTHETIC data in {folder}")
    raise SystemExit(1 if (report["status"] == "FAIL").any() else 0)


if __name__ == "__main__":
    main()
