import runpy
import unittest
from pathlib import Path


collector = runpy.run_path(str(Path(__file__).resolve().parents[1] / 'scripts/collect-youtube-channels.py'))
shorts_views = collector['shorts_views']


class ShortsCountsTest(unittest.TestCase):
    def test_legacy_count(self):
        self.assertEqual(shorts_views({'secondaryText': {'content': '조회수 1.2만회'}}), 12000)

    def test_second_row_count(self):
        self.assertEqual(shorts_views({'secondRow': {'metadataParts': [
            {'text': {'content': '조회수 16만회'}}
        ]}}), 160000)

    def test_missing_is_not_zero_or_unrelated_number(self):
        self.assertIsNone(shorts_views({}))
        self.assertIsNone(shorts_views({'secondRow': {'metadataParts': [
            {'text': {'content': '3일 전'}}
        ]}}))
        self.assertIsNone(shorts_views({'secondRow': {'metadataParts': [
            {'text': {'content': '조회수 없음'}}
        ]}}))

    def test_explicit_zero(self):
        self.assertEqual(shorts_views({'secondRow': {'metadataParts': [
            {'text': {'content': '조회수 0회'}}
        ]}}), 0)


if __name__ == '__main__':
    unittest.main()
