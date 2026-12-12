from __future__ import annotations

import os
from pathlib import Path
from typing import Any

from dotenv import find_dotenv, load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles

from .calllog import new_run_id, recent_calls
from .reports import ReportNotFound, delete_report, get_report, list_reports, save_report, update_scenario
from .score import build_rules_report
from .synthesize import synthesize
from .web import live_search

load_dotenv(find_dotenv())

ROOT = Path(__file__).parent
app = FastAPI(title="SONA SCAN")
app.mount("/data", StaticFiles(directory=ROOT / "data"), name="data")
app.mount("/static", StaticFiles(directory=ROOT / "static"), name="static")
V2_DIR = ROOT / "static" / "v2"


@app.get("/")
def index() -> FileResponse:
    return FileResponse(ROOT / "static" / "index.html")


@app.post("/api/analyze")
def analyze(payload: dict[str, Any]) -> dict[str, Any]:
    try:
        report = build_rules_report(payload)
    except (KeyError, ValueError, TypeError) as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    run_id = new_run_id()
    report["meta"] = {**(report.get("meta") or {}), "run_id": run_id}
    live = False
    recommendations = None
    live_note = None
    try:
        web_result = live_search(payload, report["matches"], run_id)
        sources = web_result["sources"]
        report["sources"] = sources
        if sources:
            live = True
        model = os.getenv("CLAUDE_MODEL", "claude-sonnet-5-5")
        recommendations = synthesize(report["matches"], sources, payload, model)
    except Exception:
        live_note = "Live search unavailable"

    if recommendations:
        by_feature = {item["feature_id"]: item for item in recommendations}
        for match in report["matches"]:
            match.update(by_feature.get(match["feature_id"], {}))
        report["live"] = live
    else:
        report["live"] = False
        live_note = "Live search unavailable"

    report["live_note"] = live_note
    try:
        report["report_id"] = save_report(report)
    except Exception:
        report["report_id"] = None
    return report


@app.get("/api/reports")
def reports_index() -> list[dict[str, Any]]:
    return list_reports()


@app.get("/api/reports/{report_id}")
def reports_get(report_id: str) -> dict[str, Any]:
    try:
        return get_report(report_id)
    except ReportNotFound as exc:
        raise HTTPException(status_code=404, detail="Report not found") from exc


@app.put("/api/reports/{report_id}/scenario")
def reports_scenario(report_id: str, scenario: dict[str, Any]) -> dict[str, Any]:
    try:
        return update_scenario(report_id, scenario)
    except ReportNotFound as exc:
        raise HTTPException(status_code=404, detail="Report not found") from exc
    except (ValueError, TypeError) as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.delete("/api/reports/{report_id}")
def reports_delete(report_id: str) -> dict[str, bool]:
    try:
        delete_report(report_id)
    except ReportNotFound as exc:
        raise HTTPException(status_code=404, detail="Report not found") from exc
    return {"deleted": True}


@app.get("/api/calls")
def calls(minutes: float = 10) -> dict[str, Any]:
    """Tavily calls made in the last N minutes, newest first. Use during a demo to prove live calls."""
    return recent_calls(minutes)


@app.get("/v2")
def v2_redirect() -> RedirectResponse:
    return RedirectResponse("/v2/")


V2_DIR.mkdir(parents=True, exist_ok=True)
app.mount("/v2", StaticFiles(directory=V2_DIR, html=True), name="v2")
