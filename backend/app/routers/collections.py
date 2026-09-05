"""
Collections — user-created lists of saved cafes ("Date spots", "Work cafes", etc.)

All endpoints require authentication (JWT via Authorization header).
A user can only see/modify their own collections.
"""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..database import get_db
from ..auth import get_current_user
from ..models import User, Collection, CollectionItem, Cafe
from ..schemas import (
    CollectionCreate, CollectionUpdate, CollectionOut,
    CollectionDetail, CafeSummary,
)

router = APIRouter(prefix="/collections", tags=["collections"])


@router.get("", response_model=list[CollectionOut])
def list_collections(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    collections = (
        db.query(Collection)
        .filter(Collection.user_id == user.id)
        .order_by(Collection.created_at.desc())
        .all()
    )
    return [
        CollectionOut(
            id=c.id,
            name=c.name,
            emoji=c.emoji,
            created_at=c.created_at,
            cafe_count=len(c.items),
        )
        for c in collections
    ]


@router.post("", response_model=CollectionOut, status_code=201)
def create_collection(
    body: CollectionCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    collection = Collection(
        user_id=user.id,
        name=body.name,
        emoji=body.emoji,
    )
    db.add(collection)
    db.commit()
    db.refresh(collection)
    return CollectionOut(
        id=collection.id,
        name=collection.name,
        emoji=collection.emoji,
        created_at=collection.created_at,
        cafe_count=0,
    )


@router.get("/{collection_id}", response_model=CollectionDetail)
def get_collection(
    collection_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    collection = _get_user_collection(db, user, collection_id)
    cafes = [
        CafeSummary.model_validate(item.cafe)
        for item in collection.items
        if item.cafe is not None
    ]
    return CollectionDetail(
        id=collection.id,
        name=collection.name,
        emoji=collection.emoji,
        created_at=collection.created_at,
        cafes=cafes,
    )


@router.put("/{collection_id}", response_model=CollectionOut)
def update_collection(
    collection_id: str,
    body: CollectionUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    collection = _get_user_collection(db, user, collection_id)
    if body.name is not None:
        collection.name = body.name
    if body.emoji is not None:
        collection.emoji = body.emoji
    db.commit()
    db.refresh(collection)
    return CollectionOut(
        id=collection.id,
        name=collection.name,
        emoji=collection.emoji,
        created_at=collection.created_at,
        cafe_count=len(collection.items),
    )


@router.delete("/{collection_id}", status_code=204)
def delete_collection(
    collection_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    collection = _get_user_collection(db, user, collection_id)
    db.delete(collection)
    db.commit()


@router.post("/{collection_id}/cafes/{place_id}", status_code=201)
def add_cafe_to_collection(
    collection_id: str,
    place_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    collection = _get_user_collection(db, user, collection_id)

    # Verify the cafe exists
    cafe = db.query(Cafe).filter(Cafe.place_id == place_id).first()
    if cafe is None:
        raise HTTPException(status_code=404, detail="Cafe not found")

    # Check for duplicate
    existing = (
        db.query(CollectionItem)
        .filter(CollectionItem.collection_id == collection_id)
        .filter(CollectionItem.place_id == place_id)
        .first()
    )
    if existing:
        raise HTTPException(status_code=409, detail="Cafe already in this collection")

    item = CollectionItem(collection_id=collection_id, place_id=place_id)
    db.add(item)
    db.commit()
    return {"status": "added"}


@router.delete("/{collection_id}/cafes/{place_id}", status_code=204)
def remove_cafe_from_collection(
    collection_id: str,
    place_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    collection = _get_user_collection(db, user, collection_id)
    item = (
        db.query(CollectionItem)
        .filter(CollectionItem.collection_id == collection_id)
        .filter(CollectionItem.place_id == place_id)
        .first()
    )
    if item is None:
        raise HTTPException(status_code=404, detail="Cafe not in this collection")
    db.delete(item)
    db.commit()


def _get_user_collection(db: Session, user: User, collection_id: str) -> Collection:
    """Helper — fetches a collection and verifies ownership."""
    collection = db.query(Collection).filter(Collection.id == collection_id).first()
    if collection is None:
        raise HTTPException(status_code=404, detail="Collection not found")
    if collection.user_id != user.id:
        raise HTTPException(status_code=403, detail="Not your collection")
    return collection
