# Claude Code prompts: SONA SCAN (Build Day, Python version)

Build window: 12:50 PM to demos (afternoon). Plan for about 3 hours. Aim to be demo-ready by 3:30 PM.

Track: 1, City Hall Decoded. Tavily skills stacked: search + extract (research only if time allows).

## Setup (12:50 to 1:00)
1. In the starter repo folder (cloned, keys in `.env`, smoke test passed): `uv add fastapi "uvicorn[standard]"`
2. `mkdir -p sona_scan/data sona_scan/static`
3. Copy in: the SONA SCAN `CLAUDE.md` (it replaces the starter's; add the line `@AGENTS.md` at its top so the starter's guide still loads), plus `opportunities.json` and `demo-cupola.json` into `sona_scan/data/`
4. Open Claude Code in the repo folder

## Prompt 1 (1:00): the rules-only app

```
Read CLAUDE.md, quickstart/claude.py and sona_scan/data/opportunities.json. Build layer 1 of SONA SCAN only (rules, no Tavily or Claude yet).

FastAPI app in sona_scan/app.py: GET / serves sona_scan/static/index.html; POST /api/analyze takes the property and the 3 picked features with their answers, and returns scores from sona_scan/score.py (pure functions). Serve the data folder at /data.

The page, one HTML file with inline CSS and JS:
Headline at the top: "What could your empty space become, and who do you call?" Write all copy for a church, small landlord or neighborhood group, not a developer.
Step 1, Enter property: name, address, property type (dropdown: church or faith building, small rental property, neighborhood lot, community center, school, storefront, historic building, other), total size, and a "Load demo: Cupola Building" button that fills the form from /data/demo-cupola.json.
Step 2, Scan: show all features from opportunities.json as cards. The user picks exactly 3 (disable the rest once 3 are picked). For each picked feature, ask the scoring.modifiers questions as yes/no toggles (size as large/typical/small), defaulting to the neutral choice. One big "Analyze" button.
Step 3, Report: property name, overall score as a large number with its band label and advice, then 3 cards sorted by score. Each card: the overlooked asset, its score, the new use plus other uses, revenue types, community benefit, partners, evidence with source links, and "What to investigate next". Add the disclaimer, a Print button, and a "Book a Property Intelligence session" button to the calendly link.

Use the colors and fonts in CLAUDE.md. Run it with uv run uvicorn sona_scan.app:app --reload --port 8000 and fix any errors.
```

## Prompt 2 (1:30): Tavily search + extract

```
Add layer 2 from CLAUDE.md in sona_scan/web.py with TavilyClient. Read .agents/skills/tavily-sdk/SKILL.md and its search and extract references first.

Run 3 searches in parallel for the property's address and neighborhood:
1. Zoning, NPU, permits and public meetings that touch this address (Atlanta), limited to the city domains in CLAUDE.md
2. City programs, grants and services for this kind of space, limited to the city domains in CLAUDE.md
3. Local partners for the top new use of each picked feature (open search)
If 1 or 2 come back empty, rerun once without the domain limit. Then extract the top 3 city pages with a query about this property and its features, chunks_per_source 3.

Follow the Tavily rules in CLAUDE.md. Number all sources S1, S2... For now, show them on the report under "Found on the web today, not verified. Confirm with the office named." Test with the Cupola demo.
```

## Prompt 3 (2:00): Claude writes the 3 recommendations

```
Add layer 3 from CLAUDE.md in sona_scan/synthesize.py. Use the claude-api skill. Send Claude the 3 scored table matches (uses, partners, benefit, revenue, evidence, next_step) plus the numbered Tavily sources and extracted passages. Use structured outputs with the fields in CLAUDE.md, and the model from CLAUDE_MODEL (default: DEFAULT_MODEL in quickstart/claude.py). Follow every Claude API rule and server check in CLAUDE.md.

Each card answers the resident's question in this order: what it could become (new_use), what the city says about it (city_context), who to call (who_to_call), then community_benefit, revenue_model, partners and next_step, with source chips (S1, S2) that link to the URL. Keep the rules score and the table evidence on each card. If anything fails, show the rules-only report with a "Live search unavailable" note.

Show a loading state with 4 steps: Scoring, Searching the web, Reading city pages, Writing recommendations.
```

## Prompt 4 (2:30): demo safety

```
Add a hidden "use saved demo" switch (press D three times) that loads sona_scan/data/demo-cache.json and shows a small "Saved run from earlier today" note. Then add a tiny script, uv run python -m sona_scan.save_demo, that runs the demo address through /api/analyze and saves the result to demo-cache.json. Run it once now.
```

## Then (2:45 to 3:30)
| Time | Prompt |
| --- | --- |
| 2:45 | `Make the report print cleanly on letter paper: 1 to 2 pages, no cut-off cards, sources listed at the end as short text.` |
| 3:00 | `Add a Leaflet map (CDN) with one pin at the property's lat/lng. Hide it if there are no coordinates.` (skip if behind) |
| 3:10 | Freeze code. Run `uv run python -m sona_scan.save_demo` again so the backup is fresh. Open the report and check every source link works. |
| 3:20 | Rehearse the 2-minute pitch (demo-site.md) twice with the saved run, once live. Print or save the report as a PDF as the last-resort backup. |
| 3:30 | Buffer for bugs and the 2-minute pitch. |

**Third Tavily skill (only if done early):** `Add a "Deep brief" button that runs Tavily research with model mini on this property and shows the cited report below the cards. Poll get_research. Never block the main report on it.`

## If you get stuck
- `Something is broken. Read the error in the terminal and browser console, explain it in one line, then fix it.`
- `Undo your last change and try a simpler approach.`
- **Claude rejects the key:** it's not from the organization with credits, or `.env` did not load. Restart uvicorn.
- **"No credits" from Claude:** use a teammate's key for now and tell the host (the starter README says one working key per team is enough).
- **Tavily key or credit error:** wrong key or out of credits. Ask the host.
- **400 from Claude:** remove `temperature`, `top_p` or `budget_tokens`, and check the model id.

## If you recruit one builder
- **Who:** one Claude Code builder who can wire Tavily and the Claude API in Python. One person, not a team.
- **Send them:** this file, `CLAUDE.md`, `opportunities.json`, `demo-cupola.json`
- **They own:** Tavily and Claude calls (prompts 2 to 4)
- **You own:** prompt 1, checking every recommendation against your judgment, the demo and the pitch
- **Rule:** no new features after 3:10. Protect the demo.

## Leave for version 2
- React front end on the same `/api/analyze`
- Revenue calculator (only with sourced numbers; label results "modeled scenario")
- Saving reports or user accounts
- Deploy (demo from your laptop is fine)
