"""Only positive DMS resignation evidence may exclude a creator."""
import importlib.util
from pathlib import Path
import unittest

spec = importlib.util.spec_from_file_location('roster', Path(__file__).resolve().parents[1] / 'scripts/sync-sales-dms-roster.py')
roster = importlib.util.module_from_spec(spec)
spec.loader.exec_module(roster)


class EmploymentTests(unittest.TestCase):
    def state(self, rows):
        payload = {'showrooms': {'A': {'dmsShowroom': 'Shop'}}}
        return roster.youtube_employment(payload, rows, [{'cdsid': 'A', 'name': 'Test'}])['A:Test']

    def row(self, **changes):
        return {'전시장명': 'Shop', '직원명': 'Test', '퇴사일자': '2026-01-01', **changes}

    def test_missing_employee_is_not_resignation(self):
        self.assertEqual(self.state([]), 'unknown')

    def test_explicit_resignation_is_confirmed(self):
        self.assertEqual(self.state([self.row()]), 'retired')

    def test_active_record_wins_over_old_resignation(self):
        self.assertEqual(self.state([self.row(), self.row(퇴사일자='')]), 'active')

    def test_other_showroom_namesake_is_not_removed(self):
        self.assertEqual(self.state([self.row(전시장명='Other')]), 'unknown')

    def test_ambiguous_records_stay_visible(self):
        self.assertEqual(self.state([self.row(), self.row()]), 'unknown')

    def test_invalid_resignation_date_fails_verification(self):
        with self.assertRaises(ValueError):
            self.state([self.row(퇴사일자='not-a-date')])


if __name__ == '__main__':
    unittest.main()
