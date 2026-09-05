"""
Auth utilities for Phase 2.

- Verifies tokens from Google/Apple sign-in
- Issues JWTs for authenticated API access
- Provides a FastAPI dependency (get_current_user) that protects endpoints
"""
import os
import jwt
import httpx
from datetime import datetime, timedelta, timezone
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session

from .database import get_db
from .models import User

# --- Config ---

JWT_SECRET = os.getenv("JWT_SECRET", "change-me-in-production")
JWT_ALGORITHM = "HS256"
JWT_EXPIRE_DAYS = 30

security = HTTPBearer()


# --- JWT ---

def create_jwt(user_id: str) -> str:
    payload = {
        "sub": user_id,
        "exp": datetime.now(timezone.utc) + timedelta(days=JWT_EXPIRE_DAYS),
        "iat": datetime.now(timezone.utc),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


def decode_jwt(token: str) -> dict:
    try:
        return jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")


# --- Social token verification ---

async def verify_google_token(token: str) -> dict:
    """
    Verifies a Google ID token by calling Google's tokeninfo endpoint.
    Returns {"sub": "google-user-id", "email": "...", "name": "..."}.
    """
    async with httpx.AsyncClient() as client:
        resp = await client.get(
            f"https://oauth2.googleapis.com/tokeninfo?id_token={token}"
        )
    if resp.status_code != 200:
        raise HTTPException(status_code=401, detail="Invalid Google token")
    data = resp.json()
    return {
        "sub": data["sub"],
        "email": data.get("email"),
        "name": data.get("name"),
    }


async def verify_apple_token(token: str) -> dict:
    """
    Verifies an Apple identity token.
    Apple tokens are JWTs signed by Apple — we decode and verify them
    against Apple's public keys.
    """
    # Fetch Apple's public keys
    async with httpx.AsyncClient() as client:
        resp = await client.get("https://appleid.apple.com/auth/keys")
    if resp.status_code != 200:
        raise HTTPException(status_code=401, detail="Could not fetch Apple keys")

    apple_keys = resp.json()["keys"]

    # Decode the token header to find which key was used
    try:
        unverified_header = jwt.get_unverified_header(token)
    except jwt.DecodeError:
        raise HTTPException(status_code=401, detail="Invalid Apple token")

    # Find the matching key
    key_data = None
    for key in apple_keys:
        if key["kid"] == unverified_header["kid"]:
            key_data = key
            break

    if key_data is None:
        raise HTTPException(status_code=401, detail="Apple key not found")

    # Build the public key and verify
    public_key = jwt.algorithms.RSAAlgorithm.from_jwk(key_data)
    try:
        payload = jwt.decode(
            token,
            public_key,
            algorithms=["RS256"],
            audience=os.getenv("APPLE_CLIENT_ID", ""),
            issuer="https://appleid.apple.com",
        )
    except jwt.InvalidTokenError as e:
        raise HTTPException(status_code=401, detail=f"Apple token verification failed: {e}")

    return {
        "sub": payload["sub"],
        "email": payload.get("email"),
        "name": None,  # Apple only sends name on first sign-in; app must cache it
    }


# --- Find or create user ---

def find_or_create_user(
    db: Session,
    provider: str,
    provider_user_id: str,
    email: str | None,
    name: str | None,
) -> User:
    user = db.query(User).filter(User.provider_user_id == provider_user_id).first()
    if user:
        # Update email/name if they've changed (Google can update these)
        if email and user.email != email:
            user.email = email
        if name and user.name != name:
            user.name = name
        db.commit()
        return user

    user = User(
        auth_provider=provider,
        provider_user_id=provider_user_id,
        email=email,
        name=name,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


# --- FastAPI dependency ---

def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_db),
) -> User:
    """
    Dependency for protected endpoints. Extracts the JWT from the
    Authorization header, decodes it, and returns the User.
    """
    payload = decode_jwt(credentials.credentials)
    user_id = payload.get("sub")
    if not user_id:
        raise HTTPException(status_code=401, detail="Invalid token payload")

    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    return user
