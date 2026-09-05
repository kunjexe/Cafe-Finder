"""
Pydantic schemas — shape of data returned by the API.
Kept separate from the ORM model so the API contract can evolve
independently of the DB schema.
"""
from datetime import datetime
from typing import Optional
from pydantic import BaseModel


# --- Cafe schemas (Phase 1, unchanged) ---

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
    photo_urls: list[str] = []
    last_scored_at: Optional[datetime] = None
    google_rating: Optional[float] = None
    google_review_count: Optional[int] = None

    class Config:
        from_attributes = True


# --- Auth schemas (Phase 2) ---

class AuthRequest(BaseModel):
    """Token from Google/Apple sign-in SDK, sent by the mobile app."""
    token: str

class AuthResponse(BaseModel):
    """Returned after successful auth — JWT for subsequent requests."""
    access_token: str
    user: "UserProfile"

class UserProfile(BaseModel):
    id: str
    email: Optional[str] = None
    name: Optional[str] = None
    auth_provider: str

    class Config:
        from_attributes = True


# --- Collection schemas (Phase 2) ---

class CollectionCreate(BaseModel):
    name: str
    emoji: Optional[str] = "☕"

class CollectionUpdate(BaseModel):
    name: Optional[str] = None
    emoji: Optional[str] = None

class CollectionOut(BaseModel):
    id: str
    name: str
    emoji: Optional[str] = None
    created_at: datetime
    cafe_count: int = 0

class CollectionDetail(BaseModel):
    id: str
    name: str
    emoji: Optional[str] = None
    created_at: datetime
    cafes: list[CafeSummary] = []

class CollectionItemOut(BaseModel):
    place_id: str
    added_at: datetime
