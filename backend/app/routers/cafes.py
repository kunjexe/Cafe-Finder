"""
GET /cafes and GET /cafes/{place_id}

Per the design spec (Section 3), this router ONLY reads from the DB.
It never calls Google Places or an LLM — that all happens offline in
the scoring pipeline (see scoring_pipeline/). Do not add external API
calls here without updating the spec + Constraints.md first.
"""
import math
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Cafe
from ..schemas import CafeSummary, CafeDetail

router = APIRouter(prefix="/cafes", tags=["cafes"])


def _haversine_km(lat1, lng1, lat2, lng2) -> float:
    """Great-circle distance in km between two lat/lng points."""
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lng2 - lng1)
    a = math.sin(dphi / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dlambda / 2) ** 2
    return 2 * r * math.asin(math.sqrt(a))


@router.get("", response_model=list[CafeSummary])
def list_cafes(
    lat: float = Query(..., ge=-90, le=90),
    lng: float = Query(..., ge=-180, le=180),
    radius_km: float = Query(2.0, gt=0, le=20, description="Search radius in km"),
    db: Session = Depends(get_db),
):
    """
    Nearby cafes within radius_km of (lat, lng), sorted by score descending.
    Cafes with no score yet (not yet processed by the pipeline) are excluded.
    """
    # Coarse bounding box first (cheap, uses the DB), then precise haversine filter in Python.
    # Fine for Berlin-scale data volumes; revisit with PostGIS if this becomes a bottleneck.
    lat_delta = radius_km / 111.0
    lng_delta = radius_km / (111.0 * max(math.cos(math.radians(lat)), 0.01))

    candidates = (
        db.query(Cafe)
        .filter(Cafe.score.isnot(None))
        .filter(Cafe.lat.between(lat - lat_delta, lat + lat_delta))
        .filter(Cafe.lng.between(lng - lng_delta, lng + lng_delta))
        .all()
    )

    nearby = [c for c in candidates if _haversine_km(lat, lng, c.lat, c.lng) <= radius_km]
    nearby.sort(key=lambda c: c.score, reverse=True)
    return nearby


@router.get("/{place_id}", response_model=CafeDetail)
def get_cafe(place_id: str, db: Session = Depends(get_db)):
    cafe = db.query(Cafe).filter(Cafe.place_id == place_id).first()
    if cafe is None:
        raise HTTPException(status_code=404, detail="Cafe not found")
    return cafe
