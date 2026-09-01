# Decisions

## 2026-09-01 — SQLite for local dev, not Postgres yet
**Decision:** Start with SQLite (`backend/app/database.py`), swap to Postgres via `DATABASE_URL` env var later.
**Why:** Zero setup for early development; SQLAlchemy abstracts the difference so the swap later is just a connection string, not a rewrite.

## 2026-09-01 — Bounding box + Python haversine, not PostGIS
**Decision:** `/cafes` does a cheap DB-level bounding-box filter, then a precise haversine distance calc in Python.
**Why:** Simple, no extra DB extension needed, and totally fine at Berlin scale (low thousands of cafes). Flagged in code comments as the spot to revisit if this becomes a bottleneck (e.g. multi-city expansion).

## 2026-09-01 — Cafes with no score are excluded from results, not shown unscored
**Decision:** `GET /cafes` filters `WHERE score IS NOT NULL`.
**Why:** Matches the design spec — an unscored cafe isn't ranked yet, so showing it (e.g. at the bottom, or with a placeholder score) would misrepresent it. It'll appear once the scoring pipeline processes it.

## 2026-09-01 — Claude for scoring (not OpenAI)
**Decision:** Use the Anthropic API (`claude-sonnet-5`, vision-capable) for the review+photo scoring in `score_cafe.py`.
**Why:** Kunj's explicit choice. Model name is configurable via `CLAUDE_MODEL` env var if that needs to change later.

## 2026-09-01 — Scoring pipeline lives inside `backend/`, not as a separate top-level project
**Decision:** `scoring_pipeline/` is a subpackage of `backend/`, importing `app.models` and `app.database` directly.
**Why:** The pipeline and API must never drift out of sync on the `cafes` table schema — sharing the same SQLAlchemy models guarantees that. Splitting them into separate deployable services (if ever needed) can happen later without changing this.

## 2026-09-01 — Pipeline creates its own tables if missing
**Decision:** `run_pipeline.py` calls `Base.metadata.create_all()` itself rather than assuming the API has already run and created them.
**Why:** Caught in testing — the pipeline shouldn't depend on run order relative to the API starting up.
