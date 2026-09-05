from pathlib import Path
from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles

from .database import Base, engine
from .routers import cafes, auth, collections

# Creates tables if they don't exist yet. Fine for early dev;
# switch to Alembic migrations before this touches production data.
Base.metadata.create_all(bind=engine)

# Photos downloaded by the scoring pipeline live here — served directly,
# no Google calls happen on the live request path (see Constraints.md).
STATIC_DIR = Path(__file__).parent / "static"
STATIC_DIR.mkdir(parents=True, exist_ok=True)
(STATIC_DIR / "photos").mkdir(exist_ok=True)

app = FastAPI(
    title="Cafe Finder API",
    description="Read-only API serving pre-scored, aesthetic-ranked cafes in Berlin.",
    version="0.1.0",
)

app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")
app.include_router(cafes.router)
app.include_router(auth.router)
app.include_router(collections.router)


@app.get("/health")
def health():
    return {"status": "ok"}
