"""Сверка с Artificial Analysis API v2. Для сайта сохраняем только места в нашей выборке."""
from __future__ import annotations

import csv
import datetime as dt
import json
import math
import os
from pathlib import Path
import re
import sys
import tempfile
import time
import urllib.error
import urllib.request
from zoneinfo import ZoneInfo


MSK = ZoneInfo("Europe/Moscow")
API_URL = "https://artificialanalysis.ai/api/v2/language/models/free"
MODE = re.compile(
    r"\s*\(((?:persistent|ultra|max|xhigh|high|medium|low|minimal|non[- ]reasoning|"
    r"reasoning|default)(?:[, ][^)]*)?)\)$", re.I,
)
VERSION = re.compile(r"^\d+(?:\.\d+)*$")
MAX_BYTES = 2_000_000
MAX_PAGES = 25


def key(name: str) -> str:
    """Те же правила для дат, знаков и названия компании, что и в сводном расчёте."""
    name = re.sub(r"202[4-9]([01]\d[0-3]\d)", r"\1", name.strip().lower())
    return re.sub(r"[^a-z0-9]", "", name)


def _fetch_page(api_key: str, page: int, *, tries: int = 4, sleep=time.sleep) -> dict:
    req = urllib.request.Request(
        f"{API_URL}?page={page}",
        headers={"x-api-key": api_key, "User-Agent": "fizmat.guru/1.0"},
    )
    last: Exception | None = None
    for attempt in range(max(1, tries)):
        try:
            with urllib.request.urlopen(req, timeout=30) as response:
                if response.headers.get_content_type() != "application/json":
                    raise ValueError("format")
                contents = response.read(MAX_BYTES + 1)
            if len(contents) > MAX_BYTES:
                raise ValueError("size")
            payload = json.loads(contents.decode("utf-8"))
            if not isinstance(payload, dict):
                raise ValueError("layout")
            return payload
        except urllib.error.HTTPError as exc:
            last = exc
            if exc.code not in (429, 500, 502, 503, 504) or attempt + 1 >= tries:
                raise
        except (urllib.error.URLError, TimeoutError, OSError) as exc:
            last = exc
            if attempt + 1 >= tries:
                raise
        sleep(3 * (attempt + 1))
    assert last is not None
    raise last


def download(credential: Path, *, tries: int = 4, sleep=time.sleep) -> tuple[str, list[dict]]:
    api_key = credential.read_text(encoding="utf-8").strip()
    if not re.fullmatch(r"[A-Za-z0-9_.-]{10,200}", api_key):
        raise ValueError("source")
    rows: list[dict] = []
    version = ""
    for page in range(1, MAX_PAGES + 1):
        payload = _fetch_page(api_key, page, tries=tries, sleep=sleep)
        raw_version = payload.get("intelligence_index_version")
        if page == 1:
            version = str(raw_version).strip() if raw_version is not None else ""
            if not VERSION.fullmatch(version):
                raise ValueError("version")
        data = payload.get("data")
        if not isinstance(data, list):
            raise ValueError("layout")
        rows.extend(data)
        pagination = payload.get("pagination")
        if not isinstance(pagination, dict) or not pagination.get("has_more"):
            return version, rows
    raise ValueError("size")


def make_snapshot(version: str, items: list[dict], catalog: list[dict], now: dt.datetime) -> dict:
    if not VERSION.fullmatch(version) or not isinstance(items, list) or not items:
        raise ValueError("layout")
    best: dict[str, tuple[float, str]] = {}
    for item in items:
        if not isinstance(item, dict):
            raise ValueError("layout")
        evals = item.get("evaluations")
        if not isinstance(evals, dict):
            continue
        raw_score = evals.get("artificial_analysis_intelligence_index")
        if raw_score is None:
            continue
        if isinstance(raw_score, bool) or not isinstance(raw_score, (int, float)):
            raise ValueError("value")
        score = float(raw_score)
        if not math.isfinite(score) or not 0 <= score <= 100:
            raise ValueError("value")
        label = str(item.get("name") or "").strip()
        if not label:
            raise ValueError("value")
        suffix = MODE.search(label)
        model = key(MODE.sub("", label))
        mode = suffix[1] if suffix else ""
        if not re.fullmatch(r"[a-zA-Z0-9 ,.+_-]{0,64}", mode):
            raise ValueError("mode")
        if model and (model not in best or score > best[model][0]):
            best[model] = (score, mode)
    matches = []
    for model in catalog:
        keys = (key(model["id"]), key(model["name"]), key(model["org"] + " " + model["name"]))
        hit = max((best[k] for k in keys if k in best), key=lambda item: item[0], default=None)
        if hit:
            matches.append((model["id"], *hit))
    # Наружу выходят только места в локальном каталоге. Близкие модели с одинаковым
    # индексом делят место. Исходные строки и численные значения остаются в памяти.
    matches.sort(key=lambda match: -match[1])
    positions = {}
    start = 0
    while start < len(matches):
        end = start + 1
        while end < len(matches) and matches[end][1] == matches[start][1]:
            end += 1
        for model_id, _, mode in matches[start:end]:
            positions[model_id] = {"place": (start + 1 + end) / 2, "mode": mode}
        start = end
    if len(positions) != len(matches):
        raise ValueError("duplicate")
    stamp = now.astimezone(MSK)
    return {
        "source": "Artificial Analysis", "version": version,
        "as_of": stamp.replace(second=0, microsecond=0).isoformat(),
        "checked": stamp.isoformat(timespec="seconds"), "positions": positions,
    }


def save(snapshot: dict, target: Path) -> None:
    old = json.loads(target.read_text()) if target.exists() else {}
    n = len(snapshot["positions"])
    if (n < 10 or n < len(old.get("positions", {})) * 0.65
            or snapshot["as_of"] < old.get("as_of", "")):
        raise ValueError("incomplete")
    with tempfile.NamedTemporaryFile(mode="w", dir=target.parent, delete=False) as tmp:
        path = Path(tmp.name)
        try:
            json.dump(snapshot, tmp, ensure_ascii=False, separators=(",", ":"))
            tmp.flush()
            os.fsync(tmp.fileno())
            path.chmod(0o644)
            path.replace(target)
        finally:
            path.unlink(missing_ok=True)


if __name__ == "__main__":
    try:
        cred = Path(os.environ["CREDENTIALS_DIRECTORY"]) / "api_key"
        with Path(sys.argv[1]).open(encoding="utf-8-sig", newline="") as f:
            catalog = list(csv.DictReader(f))
        version, items = download(cred)
        result = make_snapshot(version, items, catalog, dt.datetime.now(MSK))
        save(result, Path(os.environ["STATE_DIRECTORY"]) / "aa-rank.json")
        print(f"Artificial Analysis v{result['version']} · {result['as_of']} · моделей {len(result['positions'])}")
    except Exception as exc:
        # Текст сетевой ошибки не должен раскрывать служебные детали.
        reasons = {"source", "format", "size", "layout", "version", "value",
                   "mode", "duplicate", "incomplete"}
        code = str(exc) if str(exc) in reasons else type(exc).__name__
        print(f"Artificial Analysis · сверка не удалась ({code}). Предыдущий снимок сохранён.", file=sys.stderr)
        sys.exit(1)
