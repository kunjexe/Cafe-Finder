"""
Run this to fetch Berlin cafes, score any new/stale ones, and write results to the DB.

Usage (from the backend/ directory, with venv active):
    python -m scoring_pipeline.run_pipeline

Per the design spec's error handling rules: one bad cafe should never halt
the whole batch. Each cafe is scored/persisted independently, and failures
are logged and skipped rather than raised.
"""
import sys
import time

from app.database import Base, engine

from . import config
from .google_places import search_cafes_in_berlin, get_place_details
from .score_cafe import score_cafe
from .persist import upsert_cafe, get_stale_or_missing_place_ids


def run():
    config.require_keys()
    Base.metadata.create_all(bind=engine)  # no-op if tables already exist

    print("Searching for cafes in Berlin...")
    places = search_cafes_in_berlin()
    print(f"Found {len(places)} cafes from search.")

    all_ids = [p["id"] for p in places]
    to_process = get_stale_or_missing_place_ids(all_ids, config.RESCORE_AFTER_DAYS)
    print(f"{len(to_process)} cafes are new or stale and need (re)scoring.")

    places_by_id = {p["id"]: p for p in places}

    succeeded, failed = 0, 0
    for i, place_id in enumerate(to_process, 1):
        summary = places_by_id[place_id]
        name = summary.get("displayName", {}).get("text", place_id)
        print(f"[{i}/{len(to_process)}] Scoring: {name}...")
        try:
            details = get_place_details(place_id)
            result = score_cafe(details)
            upsert_cafe(summary, details, result)
            print(f"    -> score={result['score']}, confidence={result['confidence']}")
            succeeded += 1
        except Exception as e:
            # Log and skip — do not let one bad cafe halt the batch (see Decisions.md / spec Section 6)
            print(f"    !! FAILED: {e}", file=sys.stderr)
            failed += 1

        time.sleep(1)  # light rate-limit courtesy; tune once you know real quota limits

    print(f"\nDone. Scored: {succeeded}, Failed/skipped: {failed}")


if __name__ == "__main__":
    run()
