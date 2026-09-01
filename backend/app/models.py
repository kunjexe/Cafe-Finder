"""
ORM models. Single table for Phase 1: cafes.

Schema matches docs/superpowers/specs/2026-09-01-cafe-finder-phase1-design.md
Section 4 — do not add fields here without updating that spec first
(see Constraints.md).
"""
from sqlalchemy import Column, String, Float, Integer, DateTime, JSON
from .database import Base


class Cafe(Base):
    __tablename__ = "cafes"

    place_id = Column(String, primary_key=True, index=True)
    name = Column(String, nullable=False)
    lat = Column(Float, nullable=False)
    lng = Column(Float, nullable=False)
    address = Column(String, nullable=True)

    score = Column(Float, nullable=True, index=True)  # combined 1-10, null = not yet scored
    blurb = Column(String, nullable=True)              # one-line LLM-generated reason

    photo_refs = Column(JSON, nullable=True)            # list of Google photo reference strings
    last_scored_at = Column(DateTime, nullable=True)

    google_rating = Column(Float, nullable=True)
    google_review_count = Column(Integer, nullable=True)
