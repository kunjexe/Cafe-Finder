# Cafe Finder — Phase 1 Design Spec

**Date:** 2026-09-01
**Status:** Approved
**Scope:** Phase 1 (MVP) only. Phase 2 (accounts + favorites) and Phase 3 (filters + reviews) are out of scope for this spec and will get their own design docs.

## 1. Purpose

A mobile app that helps users find cafes near them that are genuinely aesthetic and have great food — not just the nearest or highest-rated cafe by raw stars, but places that "feel" special based on how people actually describe and photograph them.

## 2. Scope

- **Geography:** Berlin only.
- **Data source:** Google Places API (Nearby/Text Search + Place Details for reviews and photos).
- **Users:** Public users eventually, but Phase 1 has no accounts — read-only, anonymous browsing.
- **Out of scope for Phase 1:** login/accounts, favorites, filters, user-submitted reviews.

## 3. Architecture

Three components:

1. **Mobile app** (React Native) — map view, cafe detail screen.
2. **Backend API** (FastAPI) — read-only service that serves pre-scored, ranked cafes to the app.
3. **Scoring pipeline** (separate scheduled Python job, not part of the live API) — periodically pulls Berlin cafes from Google Places, sends reviews + photos to an LLM for scoring, writes results to the database.

**Key principle:** the live app/API path never calls Google Places or an LLM directly. It only reads pre-scored data from the database, keeping requests fast and cheap regardless of user count. All expensive/slow work (fetching from Google, LLM scoring) happens offline in the scoring pipeline.

## 4. Components

### Scoring pipeline (scheduled — e.g. daily/weekly)

- `fetch_cafes.py` — pulls cafes in Berlin from Google Places (Nearby Search / Text Search), paginated across the city.
- `score_cafe.py` — for each new or stale cafe, pulls reviews (text) and top photos from Google Places Details, sends them to an LLM with a prompt to produce a single combined **1–10 score** (aesthetic + food quality together) plus a short one-line blurb explaining why.
- `persist.py` — upserts cafe data + score + blurb into the database, keyed by Google `place_id`.

### Backend API (FastAPI, always-on, read-only)

- `GET /cafes?lat=&lng=&radius=` — returns nearby cafes from the DB, sorted by score.
- `GET /cafes/{place_id}` — returns full detail (photos, blurb, score, hours, address) for one cafe.
- No writes, no auth in Phase 1.

### Database

Single `cafes` table:

| Field | Notes |
|---|---|
| `place_id` | Google Place ID, primary key |
| `name` | |
| `lat`, `lng` | |
| `address` | |
| `score` | Combined 1–10 aesthetic + food score |
| `blurb` | One-line LLM-generated reason |
| `photo_refs` | Google photo references |
| `last_scored_at` | Timestamp, used to detect staleness |
| `google_rating`, `google_review_count` | Kept for reference / tie-breaking |

### Mobile app

- **Map screen** — fetches `/cafes` for the current viewport, renders pins sized/colored by score. This is the home screen.
- **Detail screen** — fetches `/cafes/{place_id}`, shows photos, blurb, score, address, hours.

## 5. Data Flow

**Scoring pipeline (offline):**
`fetch_cafes.py` calls Google Places → gets cafe list + place_ids → for each new/stale cafe, `score_cafe.py` pulls reviews + photos via Place Details → sends to the LLM with a combined-score prompt → `persist.py` upserts the result into `cafes`.

**Live app request:**
User opens map → app calls `GET /cafes?lat=&lng=&radius=` → FastAPI queries the DB only (no external calls) → returns sorted cafe list → app renders pins → user taps a pin → app calls `GET /cafes/{place_id}` → returns cached detail.

## 6. Error Handling

- **Pipeline failures** (Google API rate limit, LLM timeout, malformed review data): log and skip that cafe; retry on the next scheduled run. A single bad cafe must not halt the batch.
- **Missing photos/reviews:** score with reduced confidence (e.g. rating-only) rather than skipping the cafe entirely, so sparse/new cafes still appear, just ranked lower.
- **API layer:** standard FastAPI validation (bad lat/lng, missing params → 422). A cafe with no score yet simply does not appear in results until scored.

## 7. Testing

- **Pipeline:** unit tests on `score_cafe.py` with mocked LLM responses to verify parsing/scoring logic; a small integration test against a handful of real Berlin cafes to sanity-check output quality.
- **API:** FastAPI test client — verify `/cafes` sorts correctly, handles empty results, handles bad params.
- **Mobile:** component tests for map rendering with mock cafe data; manual QA for the subjective "does this look aesthetic" judgment call.

## 8. Decisions Log (summary)

- React Native for mobile, FastAPI for backend (chosen partly to build backend/LLM-pipeline skills).
- Aesthetic + food quality inferred from Google data (ratings, reviews, photos) via LLM — not manual tagging.
- Hybrid precompute + cache scoring (not live-scoring, not pure rule-based) — balances quality against cost/latency at scale.
- Single combined score (not separate aesthetic/food scores) — simpler to rank by; blurb carries the "why."
- Map-first home screen, not a list or toggle.
- Phased rollout: Phase 1 (this spec) → Phase 2 accounts/favorites → Phase 3 filters/reviews.
