# Architecture

High-level map. See the full design spec for detail:
`docs/superpowers/specs/2026-09-01-cafe-finder-phase1-design.md`

```
┌─────────────────┐        ┌──────────────────┐
│  Mobile app      │───────▶│  Backend API      │───────▶ DB (cafes table)
│  (React Native)  │  HTTP  │  (FastAPI, read-  │  reads
└─────────────────┘        │   only)            │
                            └──────────────────┘
                                     ▲
                                     │ writes
                            ┌──────────────────┐
                            │  Scoring pipeline  │───────▶ Google Places API
                            │  (scheduled job)   │───────▶ LLM (vision + text)
                            └──────────────────┘
```

**Rule:** the live request path (mobile app → backend API → DB) never touches
Google Places or an LLM. All expensive/slow work happens offline in the
scoring pipeline, which writes results the API just reads back.

## Modules

- `backend/app/` — FastAPI app, DB models, read-only routes
- `backend/scoring_pipeline/` — fetches Berlin cafes from Google Places, scores them via Claude (vision + text), writes to DB. Run manually via `python -m scoring_pipeline.run_pipeline` for now; scheduling (cron) comes later.
- `mobile/` — not yet built; React Native app (map + detail screens)

## Scoring pipeline internals

- `google_places.py` — text search for cafes, place details (reviews/photos), photo byte fetching
- `score_cafe.py` — builds the Claude prompt (review text + up to 3 photos), parses the JSON response into `{score, blurb, confidence}`
- `persist.py` — upserts into the shared `cafes` table; also determines which cafes are new or stale (>30 days since last score) and need (re)processing
- `run_pipeline.py` — orchestrates the above, logs progress, skips individual cafe failures without halting the batch
