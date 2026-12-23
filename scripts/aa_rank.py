"""Сверка с подключённой выгрузкой. Для сайта сохраняем только места в нашей выборке."""
from __future__ import annotations

import csv
import datetime as dt
import io
import json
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
MODE = re.compile(
    r"\s*\(((?:persistent|ultra|max|xhigh|high|medium|low|minimal|non[- ]reasoning|"
    r"reasoning|default)(?:[, ][^)]*)?)\)$", re.I,
)
STAMP = re.compile(r"Обновлено (\d\d\.\d\d\.\d{4} \d\d:\d\d) МСК.*Индекс AA v([\d.]+)")


def key(name: str) -> str:
    """Те же правила для дат, знаков и названия компании, что и в сводном расчёте."""
    name = re.sub(r"202[4-9]([01]\d[0-3]\d)", r"\1", name.strip().lower())
    return re.sub(r"[^a-z0-9]", "", name)


def download(credential: Path, *, tries: int = 4, sleep=time.sleep) -> str:
    doc, gid = credential.read_text().split()
    if not re.fullmatch(r"[a-zA-Z0-9_-]{20,100}", doc) or not gid.isdecimal():
        raise ValueError("source")
    url = (f"https://docs.google.com/spreadsheets/d/{doc}/export?"
           f"format=csv&gid={gid}&range=A3:C300")
    req = urllib.request.Request(url, headers={"User-Agent": "fizmat.guru/1.0"})
    last: Exception | None = None
    for attempt in range(max(1, tries)):
        try:
            with urllib.request.urlopen(req, timeout=30) as response:
                if response.headers.get_content_type() != "text/csv":
                    raise ValueError("format")
                contents = response.read(256_001)
            if len(contents) > 256_000:
                raise ValueError("size")
            return contents.decode("utf-8-sig")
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


def make_snapshot(text: str, catalog: list[dict], now: dt.datetime) -> dict:
    rows = list(csv.reader(io.StringIO(text)))
    if len(rows) < 4 or not rows[0] or rows[2][:3] != ["№", "Модель и режим", "Интеллект"]:
        raise ValueError("layout")
    stamp = STAMP.search(rows[0][0])
    if not stamp:
        raise ValueError("date")
    updated = dt.datetime.strptime(stamp[1], "%d.%m.%Y %H:%M").replace(tzinfo=MSK)
    if updated.date() != now.astimezone(MSK).date() or updated > now + dt.timedelta(minutes=5):
        raise ValueError("freshness")
    best: dict[str, tuple[float, str]] = {}
    for row in rows[3:]:
        if len(row) < 3 or not row[2].strip():
            continue
        label = row[1].strip()
        score = float(row[2].strip().replace(",", "."))
        if not label or not 0 <= score <= 100:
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
    return {
        "source": "Artificial Analysis", "version": stamp[2], "as_of": updated.isoformat(),
        "checked": now.astimezone(MSK).isoformat(timespec="seconds"), "positions": positions,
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
        source = Path(os.environ["CREDENTIALS_DIRECTORY"]) / "source"
        with Path(sys.argv[1]).open(encoding="utf-8-sig", newline="") as f:
            catalog = list(csv.DictReader(f))
        result = make_snapshot(download(source), catalog, dt.datetime.now(MSK))
        save(result, Path(os.environ["STATE_DIRECTORY"]) / "aa-rank.json")
        print(f"Artificial Analysis v{result['version']} · {result['as_of']} · моделей {len(result['positions'])}")
    except Exception as exc:
        # Текст сетевой ошибки может содержать приватный URL.
        reasons = {"source", "format", "size", "layout", "date", "freshness", "value",
                   "mode", "duplicate", "incomplete"}
        code = str(exc) if str(exc) in reasons else type(exc).__name__
        print(f"Artificial Analysis · сверка не удалась ({code}). Предыдущий снимок сохранён.", file=sys.stderr)
        sys.exit(1)
