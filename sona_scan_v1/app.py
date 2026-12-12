from __future__ import annotations

import os
from pathlib import Path
from typing import Any

from dotenv import find_dotenv, load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from .calllog import new_run_id, recent_calls
from .score import build_rules_report
from .synthesize import synthesize
from .web import live_search

load_dotenv(find_dotenv())

ROOT = Path(__file__).parent
app = FastAPI(title="SONA SCAN")
app.mount("/data", StaticFiles(directory=ROOT / "data"), name="data")
app.mount("/static", StaticFiles(directory=ROOT / "static"), name="static")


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
    return report


@app.get("/api/calls")
def calls(minutes: float = 10) -> dict[str, Any]:
    """Tavily calls made in the last N minutes, newest first. Use during a demo to prove live calls."""
    return recent_calls(minutes)
