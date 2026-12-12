@AGENTS.md

# SONA SCAN

Hidden asset scanner by Sona Flora Studios. Show the name SONA SCAN in the page header, page title and report.

**Build Day track:** 1, City Hall Decoded (Track 2, Main Street, as the backup frame).

**Who it's for:** Atlanta residents, not developers. A church, a small landlord or a neighborhood group has an empty lot or an unused room. **Their question:** "What could this space become, and who at City Hall do I call?" SONA SCAN answers both in one report, with every answer linked to its source. (Developers are the paid version later. Not in this build.)

**Page headline:** "What could your empty space become, and who do you call?"

Built inside the Tavily starter repo, on the pattern in `quickstart/claude.py` (Anthropic SDK + `TavilyClient`, no agent framework).

## How it works (3 layers)
1. **Rules (core, always works):** `sona_scan/score.py` scores the 3 picked features from `sona_scan/data/opportunities.json`. Claude never changes a score.
2. **Live web (Tavily, 2 skills stacked):**
   - **Search, city sources first:** 3 searches in parallel about the address and neighborhood: (a) zoning, NPU, permits and public meetings, (b) city programs, grants and services, both limited to the city domains below, then (c) one open search for local partners for the top new use of each picked feature.
   - **Extract:** read the top 3 city pages found with `query` so only the relevant passages come back.
   - **City domains (`include_domains` for a and b):** `atlantaga.gov`, `citycouncil.atlantaga.gov`, `atlzoning.com` (ATL Zoning 2.0, the city's zoning rewrite), `investatlanta.com`, `atlantahousing.org`. If a and b return nothing, rerun them once without the domain limit.
3. **Synthesis (Claude API):** send Claude the 3 table matches plus the numbered sources and extracted passages. Claude returns 3 recommendations as JSON, each citing only the sources it was given.

If Tavily or Claude fails, the report still shows the rules-only version with a small "Live search unavailable" note. The demo must never break.

## Stack
- Python 3.11+ with `uv`, inside the starter repo. Add: `uv add fastapi "uvicorn[standard]"`
- `sona_scan/app.py`: FastAPI. `GET /` serves `sona_scan/static/index.html`. `POST /api/analyze` runs the 3 layers.
- Front end v1: one plain HTML file with inline CSS and JS (no build step), served at `/`.
- Front end v2: React + Vite in `sona_scan_ui/`, built into `sona_scan/static/v2/` and served at `/v2/`. Same `/api/analyze`. Rebuild after UI edits: `cd sona_scan_ui && npm run build` (or `npm run dev` on :5173, which proxies `/api` and `/data` to :8000).
- Claude: official `anthropic` Python SDK, server side only
- Tavily: `tavily-python` (`TavilyClient`), server side only
- Map: Leaflet from a CDN, OpenStreetMap tiles, one pin (optional)
- No login, no database. v2 saves each report as a JSON file in `sona_scan/reports/` (git-ignored)
- Run: `uv run uvicorn sona_scan.app:app --reload --port 8000`, open http://localhost:8000

## Keys and env (`.env`; never print or commit values)
- `ANTHROPIC_API_KEY` (from the Console organization that holds the event credits)
- `TAVILY_API_KEY` (starts with `tvly-`)
- `CLAUDE_MODEL` (optional; default to the same model id as `DEFAULT_MODEL` in `quickstart/claude.py`)

## Files
- `sona_scan/data/opportunities.json`: features, uses, partners, evidence, scoring rules
- `sona_scan/data/demo-cupola.json`: the demo property (prefill button)
- `sona_scan/data/demo-cache.json`: one saved good `/api/analyze` response for the demo address (backup if live search stalls on stage). The page shows "Saved run from earlier today" when it loads it.
- `sona_scan/score.py`: pure scoring functions
- `sona_scan/web.py`: Tavily search and extract
- `sona_scan/synthesize.py`: Claude call and output checks
- `sona_scan/app.py`: routes
- `sona_scan/static/index.html`: the v1 page
- `sona_scan/reports.py`: saved reports and calculator numbers (`/api/reports`)
- `sona_scan/calllog.py`: Tavily call log, `sona_scan/logs/tavily_calls.jsonl`, viewable at `/api/calls?minutes=10`
- `sona_scan_ui/`: the v2 React front end
- `sona_scan_v1/`: frozen copy of the working v1 package (backup, do not edit)
- `sona_scan_v2/` and `sona_scan_ui_v2/`: frozen copy of v2 with the redesign, taken before v3 work (backup, do not edit). Run alone: `uv run uvicorn sona_scan_v2.app:app --port 8002`

## Scoring (source of truth is `scoring` in opportunities.json)
- Feature score = feature `base` + modifier points from the user's answers, clamped 0 to 100
- Property score = average of the 3 picked feature scores
- Band from `scoring.bands` (first band whose `min` is met, highest first)

## Tavily rules
- Borrow the error messages in `explain()` from `quickstart/claude.py`, but call the client directly in a fixed order (this is a pipeline, not a chat agent).
- Search: `search_depth="basic"`, `max_results=5`. Queries name "Atlanta" plus the neighborhood or NPU. Searches a and b use `include_domains` (the city domains above). News-style queries add `time_range="year"`.
- Run the 3 searches in parallel (thread pool). Time out after 15 seconds and go on with what came back.
- Extract: up to 3 result URLs with `score > 0.5`, city domains first. Call `extract(urls=..., query=<the property and its picked features>, chunks_per_source=3)`.
- Number every source S1, S2, S3... Keep `title`, `url`, and `content` (or the extract chunks).
- Optional "Deep brief" button only if time allows: `research(input=..., model="mini")`, which runs async (poll `get_research`). Never on the main path.

## Claude API rules
- Use the official SDK and structured outputs (`output_config` with a JSON schema, or `client.messages.parse` with a Pydantic model). Use Claude Code's claude-api skill when writing this call. If the installed SDK rejects it, run `uv add -U anthropic`.
- Current models reject `temperature`, `top_p`, `top_k` and `budget_tokens`: do not send them. Use `thinking={"type": "adaptive"}` and effort `low` or `medium` for speed.
- Check `stop_reason` before reading the answer. On `refusal`, `max_tokens` or any error, fall back to the rules-only report.
- Output per recommendation: `feature_id`, `asset`, `new_use`, `revenue_model`, `community_benefit`, `city_context` (plans, rules, programs or public meetings that touch this site), `who_to_call` (the city office, NPU or program to contact, with its source; never a person's name unless a source names them in that role), `partners` (name, why, source_ids), `next_step`, `source_ids`
- System prompt rules for Claude: cite only the given source ids; never invent organizations, offices, rules, numbers or dollar figures; if the sources found nothing for a field, write "No local sources found"; keep each field to 1 or 2 sentences; plain words, no em dashes.
- Server checks: drop any source id that was not in the input; drop partners and offices with no source id unless they come from the table's `partners` list.

## Content rules
- Every claim shows its source link. Table evidence with `source: null` shows as written ("No hard data found..."). Never invent numbers.
- No dollar figures or ROI from Claude, Tavily or the table. Revenue shows as types only.
- v2 exception: the revenue calculator shows dollar totals built only from numbers the resident types. Nothing is prefilled. Label it "Modeled scenario" and "Not a forecast or financial advice." Prefill only if a number has a cited source in `opportunities.json`.
- Label live results "Found on the web today, not verified. Confirm with the office named." Always show `scoring.disclaimer`.
- No em dashes in UI copy. Short labels, plain words.

## Look
- White background, print-ready
- Colors: ink #1C1712, green #232D1A, gold #C6802B, coral #B8532E, ivory #F4E9D7, rule #e4dccd
- Fonts: Cormorant Garamond for headings, DM Sans for body (Google Fonts)
- Print stylesheet: hide form and buttons, keep report on 1 to 2 pages
- Write for a resident, not a developer: plain words, no jargon (say "what the city allows" not "entitlements").
- Big clear buttons, mobile friendly. Loading state with 4 steps: Scoring, Searching the web, Reading city pages, Writing recommendations.

## Calls to action
- "Book a Property Intelligence session" links to `calendly` in opportunities.json (opens new tab)
- Lawn features also link to `garden_library`
