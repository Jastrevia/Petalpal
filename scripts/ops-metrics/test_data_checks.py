"""Tests for data_checks.py on synthetic CSVs only (never a real export).

Run: python3 -m unittest scripts/ops-metrics/test_data_checks.py
"""
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from data_checks import demo_raw, load, run_checks, write_xlsx  # noqa: E402


def report(defects):
    with tempfile.TemporaryDirectory() as folder:
        frame = run_checks(*load(demo_raw(folder, defects=defects)))
    return {(row.check, row.table): (row.rowsFlagged, row.status, row.example) for row in frame.itertuples()}


class DataChecksTest(unittest.TestCase):
    def test_clean_export_has_no_failures(self):
        result = report(defects=False)
        self.assertEqual([key for key, (_, status, _) in result.items() if status == "FAIL"], [])
        self.assertEqual(result[("Failures with no stored code", "ai_job_failures_daily.csv")][:2], (4, "INFO"))
        self.assertEqual(result[("Days with no activity row", "daily_activity.csv")][:2], (0, "PASS"))

    def test_each_planted_defect_is_found_once(self):
        result = report(defects=True)
        expected = {
            ("Values that are not a date or a number", "ai_job_failures_daily.csv"):
                (1, "FAIL", "date=2026-11-10, jobType=EMBEDDING_GENERATION, code=SCHEMA_INVALID, jobs=two"),
            ("Negative counts", "ai_jobs_daily.csv"):
                (1, "FAIL", "date=2026-11-02, jobType=EMBEDDING_GENERATION, status=SUCCEEDED, jobs=-2"),
            ("Duplicate rows for one key", "daily_activity.csv"): (2, "FAIL", "date=2026-11-10"),
            ("More active users than Events on a day", "daily_activity.csv"):
                (1, "FAIL", "date=2026-11-03, events=12, activeUsers=16"),
            ("Failed jobs not matching the failures by code", "ai_jobs_daily.csv + ai_job_failures_daily.csv"):
                (1, "FAIL", "date=2026-11-02, jobType=EMBEDDING_GENERATION, failedJobs=1, codedJobs=2"),
            ("Days with no activity row", "daily_activity.csv"): (1, "INFO", "date=2026-11-06"),
        }
        for key, value in expected.items():
            self.assertEqual(result[key], value, key)
        failing = {key for key, (_, status, _) in result.items() if status == "FAIL"}
        self.assertEqual(failing, {key for key, value in expected.items() if value[1] == "FAIL"})

    def test_blank_failure_code_counts_as_unrecorded(self):
        with tempfile.TemporaryDirectory() as folder:
            demo_raw(folder, defects=False)
            path = Path(folder) / "ai_job_failures_daily.csv"
            path.write_text(path.read_text().replace("PROVIDER_TIMEOUT", ""))
            frame = run_checks(*load(folder))
        unrecorded = frame[frame["check"] == "Failures with no stored code"].iloc[0]
        self.assertEqual(unrecorded["rowsFlagged"], 9)

    def test_xlsx_is_one_excel_table_named_datachecks(self):
        from openpyxl import load_workbook
        with tempfile.TemporaryDirectory() as folder:
            frame = run_checks(*load(demo_raw(Path(folder) / "raw")))
            path = write_xlsx(frame, Path(folder) / "DataChecks.xlsx", "SYNTHETIC demo")
            sheet = load_workbook(path)["DataChecks"]
            self.assertEqual(list(sheet.tables), ["DataChecks"])
            self.assertEqual(sheet.tables["DataChecks"].ref, f"A1:F{len(frame) + 1}")
            rows = list(sheet.iter_rows(values_only=True))
        self.assertEqual(rows[0], ("check", "table", "rowsFlagged", "status", "example", "dataset"))
        self.assertEqual(sum(row[3] == "FAIL" for row in rows[1:]), 5)
        self.assertTrue(all(isinstance(row[2], int) and row[5] == "SYNTHETIC demo" for row in rows[1:]))


if __name__ == "__main__":
    unittest.main()
