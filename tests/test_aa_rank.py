import datetime as dt
import json
from pathlib import Path
import tempfile
import unittest
import urllib.error
from unittest.mock import patch

from scripts import aa_rank as aa


class AARankTest(unittest.TestCase):
    now = dt.datetime(2026, 12, 21, 10, 20, tzinfo=aa.MSK)
    text = """Обновлено 21.12.2026 09:48 МСК · Записей 5 · Индекс AA v5.1,,
,,
№,Модель и режим,Интеллект
1,Model A (High),"58,0"
2,"Model A (Max, Default Fallback)","59,0"
3,Company B (Xhigh),54
4,Model-C-20261209 (Reasoning),"54,0"
5,Model D,0
6,No data,
"""
    catalog = [
        {"id": mid, "name": name, "org": "Company"}
        for mid, name in zip("abcde", ["Model A", "B", "Model C 1209", "Model D", "No data"])
    ]

    def test_best_mode_and_ties(self):
        snap = aa.make_snapshot(self.text, self.catalog, self.now)
        self.assertEqual(snap["positions"], {
            "a": {"place": 1, "mode": "Max, Default Fallback"},
            "b": {"place": 2.5, "mode": "Xhigh"},
            "c": {"place": 2.5, "mode": "Reasoning"},
            "d": {"place": 4, "mode": ""},
        })
        self.assertEqual(snap["source"], "Artificial Analysis")
        self.assertEqual(snap["as_of"], "2026-12-21T09:48:00+03:00")
        self.assertEqual(snap["version"], "5.1")
        self.assertNotIn("Company B", json.dumps(snap))
        self.assertNotIn("59", json.dumps(snap))

    def test_reject_stale_malformed_or_future_input(self):
        for text in ("", "<html>", self.text.replace("21.12", "20.12"),
                     self.text.replace("Интеллект", "Цена"), self.text.replace("09:48", "14:00"),
                     self.text.replace("58,0", "NaN"), self.text.replace("58,0", "#REF!")):
            with self.assertRaises(ValueError):
                aa.make_snapshot(text, self.catalog, self.now)

    def test_incomplete_or_older_snapshot_preserves_last_good_file(self):
        with tempfile.TemporaryDirectory() as folder:
            file = Path(folder) / "result.json"
            data = {"positions": {str(i): {"place":i+1, "mode":""} for i in range(20)},
                    "as_of":"2026-12-21T09:48:00+03:00"}
            aa.save(data, file)
            for update in ({"positions": {}}, {"positions":dict(list(data["positions"].items())[:11])},
                           {"as_of":"2026-12-20T09:48:00+03:00"}):
                with self.assertRaises(ValueError):
                    aa.save({**data, **update}, file)
                self.assertEqual(json.loads(file.read_text()), data)

    def test_download_retries_transient_http_errors(self):
        class _Resp:
            headers = type("H", (), {"get_content_type": lambda self: "text/csv"})()
            def __enter__(self): return self
            def __exit__(self, *args): return False
            def read(self, n): return "ok".encode("utf-8")

        with tempfile.TemporaryDirectory() as folder:
            cred = Path(folder) / "source"
            cred.write_text("a" * 30 + " 12345\n", encoding="utf-8")
            sleeps = []
            err = urllib.error.HTTPError("https://docs.google.com/x", 503, "Unavailable", {}, None)
            with patch.object(aa.urllib.request, "urlopen", side_effect=[err, _Resp()]) as mocked:
                body = aa.download(cred, tries=3, sleep=sleeps.append)
        self.assertEqual(body, "ok")
        self.assertEqual(mocked.call_count, 2)
        self.assertEqual(sleeps, [3])
