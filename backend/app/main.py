from fastapi import FastAPI

from .database import Base, engine
from .routers import cafes

# Creates tables if they don't exist yet. Fine for early dev;
# switch to Alembic migrations before this touches production data.
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="Cafe Finder API",
    description="Read-only API serving pre-scored, aesthetic-ranked cafes in Berlin.",
    version="0.1.0",
)

app.include_router(cafes.router)


@app.get("/health")
def health():
    return {"status": "ok"}
