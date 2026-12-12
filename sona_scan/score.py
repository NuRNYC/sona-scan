from __future__ import annotations

import json
from pathlib import Path
from typing import Any


DATA_PATH = Path(__file__).parent / "data" / "opportunities.json"


def load_opportunities() -> dict[str, Any]:
    with DATA_PATH.open(encoding="utf-8") as handle:
        return json.load(handle)


def clamp(value: int, low: int, high: int) -> int:
    return max(low, min(high, value))


def score_feature(feature: dict[str, Any], answers: dict[str, str], data: dict[str, Any]) -> int:
    score = int(feature["base"])
    scoring = data["scoring"]

    for modifier in scoring["modifiers"]:
        applies = modifier["applies_to"]
        if applies != "all" and feature["id"] not in applies:
            continue
        modifier_id = modifier["id"]
        answer = answers.get(modifier_id, modifier["default"])
        score += int(modifier["options"].get(answer, 0))

    return clamp(score, int(scoring["min"]), int(scoring["max"]))


def get_band(score: int, data: dict[str, Any]) -> dict[str, str]:
    for band in sorted(data["scoring"]["bands"], key=lambda item: item["min"], reverse=True):
        if score >= int(band["min"]):
            return band
    return data["scoring"]["bands"][-1]


def build_rules_report(payload: dict[str, Any]) -> dict[str, Any]:
    data = load_opportunities()
    features_by_id = {feature["id"]: feature for feature in data["features"]}
    picked = payload["picked_features"]

    if not isinstance(picked, list) or len(picked) != 3:
        raise ValueError("Choose exactly 3 features.")

    matches = []
    seen = set()
    for picked_feature in picked:
        feature_id = picked_feature["id"]
        if feature_id in seen:
            raise ValueError("A feature cannot be picked more than once.")
        seen.add(feature_id)
        feature = features_by_id.get(feature_id)
        if not feature:
            raise ValueError(f"Unknown feature: {feature_id}")
        score = score_feature(feature, picked_feature.get("answers", {}), data)
        matches.append({
            "feature_id": feature_id,
            "asset": feature["asset"],
            "name": feature["name"],
            "score": score,
            "new_use": feature["top_use"],
            "other_uses": feature["other_uses"],
            "revenue_model": feature["revenue_types"],
            "revenue_types": feature["revenue_types"],
            "community_benefit": feature["community_benefit"],
            "partners": feature["partners"],
            "evidence": feature["evidence"],
            "next_step": feature["next_step"],
            "is_lawn": feature["is_lawn"],
        })

    matches.sort(key=lambda item: item["score"], reverse=True)
    property_score = round(sum(item["score"] for item in matches) / len(matches))
    band = get_band(property_score, data)

    return {
        "meta": {"name": data["meta"]["name"], "by": data["meta"]["by"]},
        "property": payload,
        "property_score": property_score,
        "band": band,
        "matches": matches,
        "sources": [],
        "live": False,
        "live_note": None,
        "calendly": data["calendly"],
        "garden_library": data["garden_library"],
        "disclaimer": data["scoring"]["disclaimer"],
    }
