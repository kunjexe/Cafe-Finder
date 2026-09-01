# Handover

## Where things stand (2026-09-01)

**Done:**
- Phase 1 design spec written and approved (`docs/superpowers/specs/2026-09-01-cafe-finder-phase1-design.md`)
- Backend skeleton built: FastAPI app, SQLAlchemy `Cafe` model, SQLite DB
- `GET /cafes` (nearby search, haversine-filtered, sorted by score) — tested, works
- `GET /cafes/{place_id}` (detail) — tested, works
- Scoring pipeline built (`scoring_pipeline/`): `google_places.py` (search + details + photo fetch), `score_cafe.py` (Claude vision scoring), `persist.py` (upsert + staleness check), `run_pipeline.py` (orchestrator)
- Pipeline logic unit-tested with fake data (upsert, staleness detection) — passes
- Pipeline's fail-fast key check verified (`config.require_keys()`)

**In progress:**
- Pipeline has NOT been run against real Google Places / Anthropic data yet — needs real API keys. Kunj is setting up the Google Places key now.

**Not started:**
- React Native mobile app
- Real Berlin cafe data in the DB (only synthetic test rows so far, all deleted after testing)
- Berlin-wide search coverage — current `search_cafes_in_berlin()` does a single text search (~20 results max); needs to be tiled into a grid for full city coverage later (flagged in code comment)

**Watch out for:**
- `cafes.db` is gitignored and gets deleted/recreated during testing — don't expect data to persist across sessions until real pipeline runs happen.
- The API filters out cafes with `score IS NULL` — until the pipeline runs, `/cafes` will always return an empty list on a fresh DB.
- Bounding-box + haversine filtering in `routers/cafes.py` is fine for Berlin-scale data but noted as a spot to revisit (PostGIS) if it ever becomes a bottleneck — see comment in that file.
- `backend/.env` (with real keys) must never be committed — `.env.example` is the template, `.env` is gitignored.
- Local dev machine needs the venv built with `python3.12`, not the system default `python3` (which is 3.14 and breaks `pydantic-core` builds).
