# Flow

## Backend request flow (current)

```
uvicorn starts app.main:app
  → Base.metadata.create_all()  (creates tables if missing)
  → app.include_router(cafes.router)  (mounts /cafes routes)

Request: GET /cafes?lat=&lng=&radius_km=
  → routers/cafes.py:list_cafes()
  → get_db() dependency opens a session
  → coarse bounding-box query (Cafe.lat/lng between deltas, score not null)
  → _haversine_km() filters candidates to precise radius
  → sorted by score, descending
  → serialized via schemas.CafeSummary
  → session closed by get_db()'s finally block

Request: GET /cafes/{place_id}
  → routers/cafes.py:get_cafe()
  → direct primary-key lookup
  → 404 if not found, else serialized via schemas.CafeDetail
```

## Not yet built
- Scoring pipeline flow (fetch → score → persist) will be documented here once built.
- Mobile app → API flow will be documented here once the RN app exists.
