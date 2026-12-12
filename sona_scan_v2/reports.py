"""Saved reports: one JSON file per report in sona_scan/reports/. No database, no accounts."""
from __future__ import annotations

import json
import math
import re
import secrets
import threading
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

REPORTS_DIR = Path(__file__).parent / "reports"
ID_PATTERN = re.compile(r"^[A-Za-z0-9_-]{6,20}$")
MAX_SCENARIO_ROWS = 12
MAX_NUMBER = 1_000_000_000
_lock = threading.Lock()


class ReportNotFound(Exception):
    pass


def _path(report_id: str) -> Path:
    if not ID_PATTERN.match(report_id):
        raise ReportNotFound(report_id)
    return REPORTS_DIR / f"{report_id}.json"


def _now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def save_report(report: dict[str, Any]) -> str:
    report_id = secrets.token_urlsafe(6)
    record = {"id": report_id, "created_at": _now(), "updated_at": _now(), "report": report, "scenario": {}}
    with _lock:
        REPORTS_DIR.mkdir(parents=True, exist_ok=True)
        _path(report_id).write_text(json.dumps(record, ensure_ascii=False, indent=2), encoding="utf-8")
    return report_id


def get_report(report_id: str) -> dict[str, Any]:
    path = _path(report_id)
    if not path.exists():
        raise ReportNotFound(report_id)
    return json.loads(path.read_text(encoding="utf-8"))


def list_reports() -> list[dict[str, Any]]:
    items = []
    if not REPORTS_DIR.exists():
        return items
    for path in REPORTS_DIR.glob("*.json"):
        try:
            record = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            continue
        report = record.get("report", {})
        prop = report.get("property", {})
        items.append({
            "id": record.get("id"),
            "created_at": record.get("created_at"),
            "name": prop.get("name") or "Your property",
            "address": prop.get("address") or "",
            "property_score": report.get("property_score"),
            "band": (report.get("band") or {}).get("label"),
            "live": report.get("live", False),
            "features": [m.get("name") for m in report.get("matches", [])],
            "has_scenario": bool(record.get("scenario")),
        })
    items.sort(key=lambda item: item["created_at"] or "", reverse=True)
    return items


def delete_report(report_id: str) -> None:
    path = _path(report_id)
    if not path.exists():
        raise ReportNotFound(report_id)
    path.unlink()


def _number(value: Any) -> float | None:
    if value in (None, ""):
        return None
    number = float(value)
    if not math.isfinite(number) or number < 0 or number > MAX_NUMBER:
        raise ValueError("Numbers must be between 0 and 1,000,000,000.")
    return number


def clean_scenario(scenario: Any, feature_ids: set[str]) -> dict[str, Any]:
    """Keep only numbers the resident typed, for features in this report."""
    if not isinstance(scenario, dict):
        raise ValueError("Scenario must be an object.")
    cleaned: dict[str, Any] = {}
    for feature_id, block in scenario.items():
        if feature_id not in feature_ids or not isinstance(block, dict):
            continue
        rows = []
        for row in (block.get("rows") or [])[:MAX_SCENARIO_ROWS]:
            if not isinstance(row, dict):
                continue
            rows.append({
                "label": str(row.get("label", ""))[:120],
                "qty": _number(row.get("qty")),
                "price": _number(row.get("price")),
                "per_year": _number(row.get("per_year")),
            })
        cleaned[feature_id] = {"rows": rows, "costs": _number(block.get("costs"))}
    return cleaned


def update_scenario(report_id: str, scenario: Any) -> dict[str, Any]:
    with _lock:
        record = get_report(report_id)
        feature_ids = {m["feature_id"] for m in record["report"].get("matches", [])}
        record["scenario"] = clean_scenario(scenario, feature_ids)
        record["updated_at"] = _now()
        _path(report_id).write_text(json.dumps(record, ensure_ascii=False, indent=2), encoding="utf-8")
    return record
