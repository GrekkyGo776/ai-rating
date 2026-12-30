import datetime as dt
import json
from pathlib import Path
import tempfile
import unittest
import urllib.error
from unittest.mock import patch

from scripts import aa_rank as aa


class AARankTest(unittest.TestCase):
    now = dt.datetime(2026, 12, 31, 2, 5, 19, tzinfo=aa.MSK)
    items = [
        {"name": "Model A (High)", "evaluations": {"artificial_analysis_intelligence_index": 58}},
        {"name": "Model A (Max, Default Fallback)", "evaluations": {"artificial_analysis_intelligence_index": 59}},
        {"name": "Company B (Xhigh)", "evaluations": {"artificial_analysis_intelligence_index": 54}},
        {"name": "Model-C-20261209 (Reasoning)", "evaluations": {"artificial_analysis_intelligence_index": 54.0}},
        {"name": "Model D", "evaluations": {"artificial_analysis_intelligence_index": 0}},
        {"name": "No data", "evaluations": {"artificial_analysis_intelligence_index": None}},
    ]
    catalog = [
        {"id": mid, "name": name, "org": "Company"}
        for mid, name in zip("abcde", ["Model A", "B", "Model C 1209", "Model D", "No data"])
    ]

    def test_best_mode_and_ties(self):
        snap = aa.make_snapshot("5.1", self.items, self.catalog, self.now)
        self.assertEqual(snap["positions"], {
            "a": {"place": 1, "mode": "Max, Default Fallback"},
            "b": {"place": 2.5, "mode": "Xhigh"},
            "c": {"place": 2.5, "mode": "Reasoning"},
            "d": {"place": 4, "mode": ""},
        })
        self.assertEqual(snap["source"], "Artificial Analysis")
        self.assertEqual(snap["as_of"], "2026-12-31T02:05:00+03:00")
        self.assertEqual(snap["checked"], "2026-12-31T02:05:19+03:00")
        self.assertEqual(snap["version"], "5.1")
        self.assertNotIn("Company B", json.dumps(snap))
        self.assertNotIn("59", json.dumps(snap))

    def test_reject_malformed_input(self):
        for version, items in (
            ("", self.items),
            ("v5", self.items),
            ("5.1", []),
            ("5.1", [{"name": "", "evaluations": {"artificial_analysis_intelligence_index": 50}}]),
            ("5.1", [{"name": "Model A", "evaluations": {"artificial_analysis_intelligence_index": True}}]),
            ("5.1", [{"name": "Model A", "evaluations": {"artificial_analysis_intelligence_index": float("nan")}}]),
            ("5.1", [{"name": "Model A", "evaluations": {"artificial_analysis_intelligence_index": 120}}]),
            ("5.1", [{"name": "Model A", "evaluations": {"artificial_analysis_intelligence_index": -1}}]),
        ):
            with self.assertRaises(ValueError):
                aa.make_snapshot(version, items, self.catalog, self.now)

    def test_incomplete_or_older_snapshot_preserves_last_good_file(self):
        with tempfile.TemporaryDirectory() as folder:
            file = Path(folder) / "result.json"
            data = {"positions": {str(i): {"place": i + 1, "mode": ""} for i in range(20)},
                    "as_of": "2026-12-31T02:05:00+03:00"}
            aa.save(data, file)
            for update in ({"positions": {}}, {"positions": dict(list(data["positions"].items())[:11])},
                           {"as_of": "2026-12-30T02:05:00+03:00"}):
                with self.assertRaises(ValueError):
                    aa.save({**data, **update}, file)
                self.assertEqual(json.loads(file.read_text()), data)

    def test_download_paginates_and_retries_transient_http_errors(self):
        class _Resp:
            headers = type("H", (), {"get_content_type": lambda self: "application/json"})()
            def __init__(self, body): self._body = json.dumps(body).encode("utf-8")
            def __enter__(self): return self
            def __exit__(self, *args): return False
            def read(self, n): return self._body

        p1 = {"intelligence_index_version": 5.1, "pagination": {"page": 1, "has_more": True},
              "data": [{"name": "Model A"}]}
        p2 = {"intelligence_index_version": 5.1, "pagination": {"page": 2, "has_more": False},
              "data": [{"name": "Model B"}]}

        with tempfile.TemporaryDirectory() as folder:
            cred = Path(folder) / "api_key"
            cred.write_text("aa_testkey1234567890\n", encoding="utf-8")
            sleeps = []
            err = urllib.error.HTTPError("https://artificialanalysis.ai/x", 503, "Unavailable", {}, None)
            with patch.object(aa.urllib.request, "urlopen", side_effect=[err, _Resp(p1), _Resp(p2)]) as mocked:
                version, rows = aa.download(cred, tries=3, sleep=sleeps.append)
        self.assertEqual(version, "5.1")
        self.assertEqual(rows, [{"name": "Model A"}, {"name": "Model B"}])
        self.assertEqual(mocked.call_count, 3)
        self.assertEqual(sleeps, [3])
