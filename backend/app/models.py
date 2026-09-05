"""
ORM models.

Phase 1: cafes (scored by the pipeline, read-only via API)
Phase 2: users, collections, collection_items (accounts + favorites)

See Decisions.md for schema change rationale.
"""
import uuid
from sqlalchemy import Column, String, Float, Integer, DateTime, JSON, ForeignKey, UniqueConstraint
from sqlalchemy.orm import relationship
from datetime import datetime, timezone
from .database import Base


def _uuid() -> str:
    return str(uuid.uuid4())


class Cafe(Base):
    __tablename__ = "cafes"

    place_id = Column(String, primary_key=True, index=True)
    name = Column(String, nullable=False)
    lat = Column(Float, nullable=False)
    lng = Column(Float, nullable=False)
    address = Column(String, nullable=True)

    score = Column(Float, nullable=True, index=True)  # combined 1-10, null = not yet scored
    blurb = Column(String, nullable=True)              # one-line LLM-generated reason

    photo_refs = Column(JSON, nullable=True)            # Google photo resource names (source of truth for refresh)
    photo_files = Column(JSON, nullable=True)            # local filenames on disk, e.g. ["<place_id>/0.jpg", ...] — served via /static
    last_scored_at = Column(DateTime, nullable=True)

    google_rating = Column(Float, nullable=True)
    google_review_count = Column(Integer, nullable=True)


class User(Base):
    __tablename__ = "users"

    id = Column(String, primary_key=True, default=_uuid)
    email = Column(String, nullable=True, index=True)
    name = Column(String, nullable=True)
    auth_provider = Column(String, nullable=False)  # "google" or "apple"
    provider_user_id = Column(String, nullable=False, unique=True, index=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc).replace(tzinfo=None))

    collections = relationship("Collection", back_populates="user", cascade="all, delete-orphan")


class Collection(Base):
    __tablename__ = "collections"

    id = Column(String, primary_key=True, default=_uuid)
    user_id = Column(String, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    name = Column(String, nullable=False)  # e.g. "Date spots", "Work cafes"
    emoji = Column(String, nullable=True, default="☕")
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc).replace(tzinfo=None))

    user = relationship("User", back_populates="collections")
    items = relationship("CollectionItem", back_populates="collection", cascade="all, delete-orphan")


class CollectionItem(Base):
    __tablename__ = "collection_items"

    id = Column(String, primary_key=True, default=_uuid)
    collection_id = Column(String, ForeignKey("collections.id", ondelete="CASCADE"), nullable=False, index=True)
    place_id = Column(String, ForeignKey("cafes.place_id"), nullable=False)
    added_at = Column(DateTime, default=lambda: datetime.now(timezone.utc).replace(tzinfo=None))

    collection = relationship("Collection", back_populates="items")
    cafe = relationship("Cafe")

    __table_args__ = (
        UniqueConstraint("collection_id", "place_id", name="uq_collection_cafe"),
    )
