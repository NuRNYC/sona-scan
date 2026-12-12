from __future__ import annotations

from typing import Any

from anthropic import Anthropic
from pydantic import BaseModel, Field


class Partner(BaseModel):
    name: str
    why: str
    source_ids: list[str] = Field(default_factory=list)


class Recommendation(BaseModel):
    feature_id: str
    asset: str
    new_use: str
    revenue_model: str
    community_benefit: str
    city_context: str
    who_to_call: str
    partners: list[Partner] = Field(default_factory=list)
    next_step: str
    source_ids: list[str] = Field(default_factory=list)


class RecommendationOutput(BaseModel):
    recommendations: list[Recommendation]


def synthesize(
    matches: list[dict[str, Any]],
    sources: list[dict[str, Any]],
    property_data: dict[str, Any],
    model: str,
) -> list[dict[str, Any]] | None:
    if not sources:
        return None

    source_text = "\n\n".join(
        f"{source['id']} | {source['title']} | {source['url']}\n{source['content']}"
        for source in sources
    )
    table_text = "\n\n".join(
        f"Feature {match['feature_id']} ({match['name']}), score {match['score']}\n"
        f"Asset: {match['asset']}\n"
        f"Top use: {match['new_use']}\n"
        f"Other uses: {', '.join(match['other_uses'])}\n"
        f"Revenue types: {', '.join(match['revenue_model'])}\n"
        f"Community benefit: {match['community_benefit']}\n"
        f"Partners: {match['partners']}\n"
        f"Evidence: {match['evidence']}\n"
        f"Next step: {match['next_step']}"
        for match in matches
    )

    system_prompt = (
        "You help Atlanta residents understand what an empty space could become and who to call. "
        "Cite only source ids given below. Never invent organizations, offices, rules, numbers or dollar figures. "
        "If the sources found nothing for a field, write 'No local sources found'. "
        "Keep each field to 1 or 2 sentences. Use plain words and no em dashes."
    )
    user_prompt = (
        f"Property: {property_data.get('name', '')}, {property_data.get('address', '')}, "
        f"{property_data.get('neighborhood', '')}, {property_data.get('npu', '')}.\n\n"
        f"RULES TABLE MATCHES:\n{table_text}\n\nNUMBERED SOURCES:\n{source_text}"
    )

    client = Anthropic()
    response = client.messages.parse(
        model=model,
        max_tokens=4096,
        system=system_prompt,
        messages=[{"role": "user", "content": user_prompt}],
        output_format=RecommendationOutput,
        thinking={"type": "adaptive"},
    )

    if getattr(response, "stop_reason", None) != "end_turn":
        return None
    parsed = getattr(response, "parsed_output", None)
    if parsed is None:
        return None

    valid_source_ids = {source["id"] for source in sources}
    table_partners = {
        partner["name"]: partner
        for match in matches
        for partner in match["partners"]
    }
    cleaned = []
    for item in parsed.recommendations:
        source_ids = [source_id for source_id in item.source_ids if source_id in valid_source_ids]
        partners = []
        for partner in item.partners:
            if partner.source_ids and any(source_id in valid_source_ids for source_id in partner.source_ids):
                partners.append({
                    "name": partner.name,
                    "why": partner.why,
                    "source_ids": [source_id for source_id in partner.source_ids if source_id in valid_source_ids],
                })
            elif partner.name in table_partners:
                partners.append({
                    "name": partner.name,
                    "why": table_partners[partner.name]["why"],
                    "url": table_partners[partner.name].get("url"),
                    "source_ids": [],
                })
        cleaned.append({
            "feature_id": item.feature_id,
            "asset": item.asset,
            "new_use": item.new_use,
            "revenue_model": item.revenue_model,
            "community_benefit": item.community_benefit,
            "city_context": item.city_context,
            "who_to_call": item.who_to_call,
            "partners": partners,
            "next_step": item.next_step,
            "source_ids": source_ids,
        })
    return cleaned
