from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor, TimeoutError
from typing import Any

from tavily import TavilyClient

from .calllog import logged_call, new_run_id


CITY_DOMAINS = [
    "atlantaga.gov",
    "citycouncil.atlantaga.gov",
    "atlzoning.com",
    "investatlanta.com",
    "atlantahousing.org",
]


def search_once(
    client: TavilyClient, query: str, domains: list[str] | None = None, run_id: str = "-", label: str = "search"
) -> dict[str, Any]:
    kwargs: dict[str, Any] = {
        "query": query,
        "search_depth": "basic",
        "max_results": 5,
    }
    if domains:
        kwargs["include_domains"] = domains
    return logged_call(
        "tavily", label, run_id, {"query": query, "domains": bool(domains)}, lambda: client.search(**kwargs)
    )


def live_search(
    property_data: dict[str, Any], matches: list[dict[str, Any]], run_id: str | None = None
) -> dict[str, Any]:
    run_id = run_id or new_run_id()
    client = TavilyClient()
    address = property_data.get("address", "")
    neighborhood = property_data.get("neighborhood", "")
    location = " ".join(value for value in [address, neighborhood, "Atlanta"] if value)
    top_uses = ", ".join(match["new_use"] for match in matches)

    queries = [
        f"{location} zoning NPU permits public meetings Atlanta",
        f"{location} city programs grants services for {top_uses}",
        f"Atlanta local partners {top_uses}",
    ]

    def run(index: int) -> dict[str, Any]:
        try:
            domains = CITY_DOMAINS if index < 2 else None
            label = f"search_{'abc'[index]}"
            result = search_once(client, queries[index], domains, run_id, label)
            if index < 2 and not result.get("results"):
                result = search_once(client, queries[index], None, run_id, label + "_retry_open")
            return {"index": index, "result": result}
        except Exception as exc:
            return {"index": index, "error": str(exc)}

    search_results = []
    with ThreadPoolExecutor(max_workers=3) as pool:
        futures = [pool.submit(run, index) for index in range(3)]
        for future in futures:
            try:
                search_results.append(future.result(timeout=15))
            except TimeoutError:
                search_results.append({"error": "Search timed out"})

    raw_results = []
    for item in search_results:
        for result in item.get("result", {}).get("results", []):
            raw_results.append(result)

    candidates = []
    seen_urls = set()
    city_domains = tuple(CITY_DOMAINS)
    for result in raw_results:
        url = result.get("url")
        if not url or url in seen_urls:
            continue
        seen_urls.add(url)
        is_city = any(domain in url.lower() for domain in city_domains)
        score = float(result.get("score") or 0)
        candidates.append((0 if is_city else 1, -score, result))
    candidates.sort(key=lambda item: (item[0], item[1]))

    extract_urls = [
        item[2]["url"]
        for item in candidates
        if float(item[2].get("score") or 0) > 0.5
    ][:3]

    extracted = {}
    if extract_urls:
        feature_names = ", ".join(match["name"] for match in matches)
        extract_query = f"{location}. Property features: {feature_names}."
        extracted = logged_call(
            "tavily", "extract", run_id, {"query": extract_query, "requested_urls": extract_urls},
            lambda: client.extract(urls=extract_urls, query=extract_query, chunks_per_source=3),
        )

    sources = []
    content_by_url = {}
    for item in extracted.get("results", []) if isinstance(extracted, dict) else []:
        url = item.get("url")
        content = item.get("raw_content") or item.get("content")
        if url and content:
            content_by_url[url] = content
        elif url and item.get("chunks"):
            content_by_url[url] = "\n\n".join(str(chunk) for chunk in item["chunks"])

    for index, candidate in enumerate(candidates[:5], start=1):
        result = candidate[2]
        url = result.get("url")
        if not url:
            continue
        title = result.get("title") or url
        content = content_by_url.get(url) or result.get("content") or ""
        sources.append({
            "id": f"S{len(sources) + 1}",
            "title": title,
            "url": url,
            "content": content,
        })

    return {
        "sources": sources,
        "queries": queries,
        "run_id": run_id,
        "search_errors": [item.get("error") for item in search_results if item.get("error")],
    }
