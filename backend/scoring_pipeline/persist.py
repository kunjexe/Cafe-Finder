"""
Writes scored cafe data into the same `cafes` table the API reads from.
Reuses app.models.Cafe directly so the pipeline and API can never drift
out of sync on schema.
"""
from datetime import datetime, timezone

from app.database import SessionLocal
from app.models import Cafe


def upsert_cafe(place_summary: dict, details: dict, score_result: dict) -> None:
    """
    place_summary: from google_places.search_cafes_in_berlin() — has id/displayName/location
    details: from google_places.get_place_details() — has photos/reviews/address
    score_result: from score_cafe.score_cafe() — has score/blurb/confidence
    """
    db = SessionLocal()
    try:
        place_id = place_summary["id"]
        photo_refs = [p["name"] for p in details.get("photos", [])[:5]]

        existing = db.query(Cafe).filter(Cafe.place_id == place_id).first()
        cafe = existing or Cafe(place_id=place_id)

        cafe.name = details.get("displayName", {}).get("text", place_summary.get("displayName", {}).get("text", "Unknown"))
        location = details.get("location", place_summary.get("location", {}))
        cafe.lat = location.get("latitude")
        cafe.lng = location.get("longitude")
        cafe.address = details.get("formattedAddress")
        cafe.score = score_result["score"]
        cafe.blurb = score_result["blurb"]
        cafe.photo_refs = photo_refs
        cafe.last_scored_at = datetime.now(timezone.utc).replace(tzinfo=None)  # naive UTC — SQLite has no tz support
        cafe.google_rating = details.get("rating")
        cafe.google_review_count = details.get("userRatingCount")

        db.add(cafe)
        db.commit()
    finally:
        db.close()


def get_stale_or_missing_place_ids(all_place_ids: list[str], rescore_after_days: int) -> list[str]:
    """
    Given a list of place_ids from a fresh search, return the ones that either
    aren't in the DB yet, or were last scored more than `rescore_after_days` ago.
    """
    from datetime import timedelta

    db = SessionLocal()
    try:
        cutoff = datetime.now(timezone.utc).replace(tzinfo=None) - timedelta(days=rescore_after_days)
        existing = {
            c.place_id: c.last_scored_at
            for c in db.query(Cafe).filter(Cafe.place_id.in_(all_place_ids)).all()
        }
        stale_or_new = []
        for pid in all_place_ids:
            last_scored = existing.get(pid)
            if last_scored is None or last_scored < cutoff:
                stale_or_new.append(pid)
        return stale_or_new
    finally:
        db.close()
