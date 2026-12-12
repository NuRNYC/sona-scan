"""Append-only log of outbound API calls, so a demo can prove Tavily was really called."""
from __future__ import annotations

import json
import logging
import threading
import time
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Callable

LOG_PATH = Path(__file__).parent / "logs" / "tavily_calls.jsonl"
_lock = threading.Lock()
logger = logging.getLogger("sona_scan.calls")
if not logger.handlers:
    handler = logging.StreamHandler()
    handler.setFormatter(logging.Formatter("%(asctime)s CALL %(message)s"))
    logger.addHandler(handler)
    logger.setLevel(logging.INFO)
    logger.propagate = False


def new_run_id() -> str:
    return uuid.uuid4().hex[:8]


def _write(entry: dict[str, Any]) -> None:
    line = json.dumps(entry, ensure_ascii=False)
    with _lock:
        LOG_PATH.parent.mkdir(parents=True, exist_ok=True)
        with LOG_PATH.open("a", encoding="utf-8") as f:
            f.write(line + "\n")
    status = "ok" if entry["ok"] else f"ERROR {entry.get('error')}"
    logger.info(
        "%s %s run=%s %dms results=%s %s",
        entry["service"], entry["kind"], entry["run_id"], entry["ms"], entry.get("results"), status,
    )


def logged_call(
    service: str,
    kind: str,
    run_id: str,
    detail: dict[str, Any],
    fn: Callable[[], Any],
) -> Any:
    """Run fn(), log the call either way, and return its result (or re-raise)."""
    start = time.perf_counter()
    entry: dict[str, Any] = {
        "ts": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "service": service,
        "kind": kind,
        "run_id": run_id,
        **detail,
    }
    try:
        result = fn()
    except Exception as exc:
        entry.update(ok=False, ms=int((time.perf_counter() - start) * 1000), error=str(exc)[:300])
        _write(entry)
        raise
    entry.update(ok=True, ms=int((time.perf_counter() - start) * 1000))
    if isinstance(result, dict):
        entry["results"] = len(result.get("results") or [])
        if result.get("failed_results"):
            entry["failed"] = len(result["failed_results"])
        if result.get("request_id"):
            entry["request_id"] = result["request_id"]
        entry["urls"] = [r.get("url") for r in (result.get("results") or []) if r.get("url")][:5]
    _write(entry)
    return result


def recent_calls(minutes: float = 10) -> dict[str, Any]:
    cutoff = datetime.now(timezone.utc) - timedelta(minutes=minutes)
    calls: list[dict[str, Any]] = []
    if LOG_PATH.exists():
        with LOG_PATH.open(encoding="utf-8") as f:
            for line in f:
                try:
                    entry = json.loads(line)
                    if datetime.fromisoformat(entry["ts"]) >= cutoff:
                        calls.append(entry)
                except (ValueError, KeyError):
                    continue
    return {
        "minutes": minutes,
        "total": len(calls),
        "ok": sum(1 for c in calls if c.get("ok")),
        "failed": sum(1 for c in calls if not c.get("ok")),
        "runs": sorted({c["run_id"] for c in calls}),
        "calls": calls[::-1],
    }
