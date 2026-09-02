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

## 2026-09-01 — Detect photo media type from Google's response, don't assume JPEG
**Decision:** `fetch_photo_bytes()` reads the actual `content-type` header Google returns and passes it through to Claude's vision API, instead of hardcoding `image/jpeg`.
**Why:** First real run against Berlin data failed 3/20 cafes with a media-type mismatch — Google serves a mix of JPEG and PNG, and Claude's vision API rejects a declared type that doesn't match the actual bytes.

## 2026-09-01 — Bare React Native CLI, not Expo
**Decision:** Mobile app scaffolded for bare RN CLI.
**Why:** Kunj's explicit choice, wants more control over native config.

## 2026-09-01 — Native stack navigation (Map -> Detail)
**Decision:** Single stack navigator with two screens, no tabs/drawer for Phase 1.
**Why:** Matches the design spec exactly — map is the home screen, tapping a pin's callout pushes to the detail screen. Nothing else is in Phase 1 scope yet.

## 2026-09-01 — Cafe photos not rendered yet in the app
**Decision:** Detail screen shows text/score info only; photo rendering deferred.
**Why:** `photo_refs` stored in the DB are Google Places photo *resource names*, not public URLs — fetching them requires the Google API key on every request. Doing that directly from the mobile client would expose the key. Needs a backend proxy endpoint (e.g. `GET /cafes/{place_id}/photo/{index}`) first — flagged as the next backend task, not skipped by accident.

## 2026-09-01 — Photos: precompute + local file serving, not a live Google proxy
**Decision:** The scoring pipeline downloads each cafe's photos once and saves them to disk (`app/static/photos/<place_id>/<index>.<ext>`), tracked in a new `Cafe.photo_files` column. The API serves them via a static file mount (`/static/photos/...`) and returns ready-to-use `photo_urls` in `GET /cafes/{place_id}`.
**Why:** Kunj's explicit choice between this and a live per-request Google proxy. Matches the existing precompute/cache architecture (see the original scoring decision above) — the live request path still never calls Google, consistent with `Constraints.md`. A live proxy would have violated that constraint and added per-view latency/cost.

## 2026-09-02 — Grid search for full Berlin coverage
**Decision:** `search_cafes_berlin_grid()` tiles Berlin into a 20-point grid (lat 52.42–52.58, lng 13.24–13.55, ~5km spacing) and runs 4 different query terms ("aesthetic cafe", "specialty coffee", "cozy cafe", "brunch cafe") at each point, deduplicating by `place_id`. Old single-search still available via `--quick` flag for testing.
**Why:** A single text search returns at most 20 results — nowhere near full city coverage. The grid approach with multiple queries catches cafes that any one query term alone would miss (a place described as "cozy" in reviews wouldn't match "aesthetic cafe"). 80 total search calls is well within the free tier, and the staleness check means only new/unseen cafes get scored on each run.
