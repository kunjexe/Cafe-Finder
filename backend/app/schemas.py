"""
Pydantic schemas — shape of data returned by the API.
Kept separate from the ORM model so the API contract can evolve
independently of the DB schema.
"""
from datetime import datetime
from typing import Optional
from pydantic import BaseModel


class CafeSummary(BaseModel):
    """Used in list responses (GET /cafes) — lightweight, map-pin friendly."""
    place_id: str
    name: str
    lat: float
    lng: float
    score: Optional[float] = None

    class Config:
        from_attributes = True


class CafeDetail(BaseModel):
    """Used in GET /cafes/{place_id} — full detail for the cafe screen."""
    place_id: str
    name: str
    lat: float
    lng: float
    address: Optional[str] = None
    score: Optional[float] = None
    blurb: Optional[str] = None
    photo_refs: Optional[list[str]] = None
    last_scored_at: Optional[datetime] = None
    google_rating: Optional[float] = None
    google_review_count: Optional[int] = None

    class Config:
        from_attributes = True
