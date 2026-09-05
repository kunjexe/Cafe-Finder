"""
POST /auth/google — verify Google ID token, return JWT
POST /auth/apple  — verify Apple identity token, return JWT
GET  /auth/me     — current user profile (requires JWT)
"""
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ..database import get_db
from ..auth import (
    verify_google_token, verify_apple_token,
    find_or_create_user, create_jwt, get_current_user,
)
from ..models import User
from ..schemas import AuthRequest, AuthResponse, UserProfile

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/google", response_model=AuthResponse)
async def login_google(body: AuthRequest, db: Session = Depends(get_db)):
    info = await verify_google_token(body.token)
    user = find_or_create_user(
        db,
        provider="google",
        provider_user_id=info["sub"],
        email=info["email"],
        name=info["name"],
    )
    token = create_jwt(user.id)
    return AuthResponse(
        access_token=token,
        user=UserProfile.model_validate(user),
    )


@router.post("/apple", response_model=AuthResponse)
async def login_apple(body: AuthRequest, db: Session = Depends(get_db)):
    info = await verify_apple_token(body.token)
    user = find_or_create_user(
        db,
        provider="apple",
        provider_user_id=info["sub"],
        email=info["email"],
        name=info["name"],
    )
    token = create_jwt(user.id)
    return AuthResponse(
        access_token=token,
        user=UserProfile.model_validate(user),
    )


@router.get("/me", response_model=UserProfile)
def get_me(user: User = Depends(get_current_user)):
    return UserProfile.model_validate(user)


@router.post("/dev", response_model=AuthResponse)
def login_dev(db: Session = Depends(get_db)):
    """
    Dev-only: creates a test user and returns a real JWT, no OAuth needed.
    Remove this before production deployment.
    """
    user = find_or_create_user(
        db,
        provider="dev",
        provider_user_id="dev-user-001",
        email="dev@cafefinder.local",
        name="Dev User",
    )
    token = create_jwt(user.id)
    return AuthResponse(
        access_token=token,
        user=UserProfile.model_validate(user),
    )
