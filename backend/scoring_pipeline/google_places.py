"""
Thin wrapper around the Google Places API (New).
Docs: https://developers.google.com/maps/documentation/places/web-service/overview

Only the fields we actually use are requested (via fieldMask) to keep cost down —
Places API bills per field group requested.
"""
import base64
from pathlib import Path
import time
import httpx

from . import config

PLACES_BASE = "https://places.googleapis.com/v1"

# Photos get saved here, served by the API via StaticFiles mount at /static/photos
PHOTOS_DIR = Path(__file__).parent.parent / "app" / "static" / "photos"


def _search_text(query: str, lat: float, lng: float, radius_m: float) -> list[dict]:
    """
    Single text-search call. Returns up to 20 places.
    Extracted so the grid search can reuse it with different center points.
    """
    url = f"{PLACES_BASE}/places:searchText"
    headers = {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": config.GOOGLE_PLACES_API_KEY,
        "X-Goog-FieldMask": (
            "places.id,places.displayName,places.location,"
            "places.rating,places.userRatingCount,places.formattedAddress"
        ),
    }
    body = {
        "textQuery": query,
        "locationBias": {
            "circle": {
                "center": {"latitude": lat, "longitude": lng},
                "radius": radius_m,
            }
        },
    }
    resp = httpx.post(url, headers=headers, json=body, timeout=30)
    resp.raise_for_status()
    return resp.json().get("places", [])


def search_cafes_in_berlin() -> list[dict]:
    """
    Original single-search function. Kept for quick test runs — returns ~20 cafes.
    For full city coverage, use search_cafes_berlin_grid() instead.
    """
    return _search_text(
        "aesthetic cafe in Berlin",
        config.BERLIN_CENTER_LAT,
        config.BERLIN_CENTER_LNG,
        config.BERLIN_SEARCH_RADIUS_M,
    )


# --- Grid search for full Berlin coverage ---

# Berlin bounding box (covers the populated/cafe-dense areas, not outer suburbs):
#   North: ~52.58 (Pankow/Reinickendorf)
#   South: ~52.42 (Neukölln/Tempelhof)
#   West:  ~13.24 (Charlottenburg/Spandau edge)
#   East:  ~13.55 (Friedrichshain/Lichtenberg)
_BERLIN_BOUNDS = {
    "lat_min": 52.42,
    "lat_max": 52.58,
    "lng_min": 13.24,
    "lng_max": 13.55,
}

# Each grid cell uses a 3km radius search. At Berlin's latitude, 0.027° lat ≈ 3km,
# 0.045° lng ≈ 3km. We step by slightly less than the diameter (5km) so circles
# overlap and we don't miss cafes near cell boundaries.
_GRID_STEP_LAT = 0.045  # ~5km north-south
_GRID_STEP_LNG = 0.070  # ~5km east-west (wider because longitude degrees are shorter at 52°N)
_GRID_RADIUS_M = 3000

# Multiple query terms to catch cafes that "aesthetic cafe" alone might miss —
# e.g. a place described as "cozy" or "specialty coffee" in reviews but not "aesthetic".
_SEARCH_QUERIES = [
    "aesthetic cafe",
    "specialty coffee",
    "cozy cafe",
    "brunch cafe",
]


def _generate_grid_points() -> list[tuple[float, float]]:
    """Generate (lat, lng) grid points covering Berlin's cafe-dense area."""
    points = []
    lat = _BERLIN_BOUNDS["lat_min"]
    while lat <= _BERLIN_BOUNDS["lat_max"]:
        lng = _BERLIN_BOUNDS["lng_min"]
        while lng <= _BERLIN_BOUNDS["lng_max"]:
            points.append((lat, lng))
            lng += _GRID_STEP_LNG
        lat += _GRID_STEP_LAT
    return points


def search_cafes_berlin_grid(verbose: bool = True) -> list[dict]:
    """
    Searches Berlin in a grid pattern with multiple query terms, deduplicates
    by place_id. Returns all unique cafes found.

    Cost: ~grid_points * len(_SEARCH_QUERIES) Google text search calls.
    With the default grid (~20 points) and 4 queries, that's ~80 search calls —
    well within the free tier.
    """
    grid = _generate_grid_points()
    if verbose:
        print(f"Grid search: {len(grid)} points × {len(_SEARCH_QUERIES)} queries = {len(grid) * len(_SEARCH_QUERIES)} search calls")

    seen_ids: set[str] = set()
    unique_places: list[dict] = []

    for i, (lat, lng) in enumerate(grid):
        for query in _SEARCH_QUERIES:
            try:
                results = _search_text(query, lat, lng, _GRID_RADIUS_M)
                for place in results:
                    pid = place["id"]
                    if pid not in seen_ids:
                        seen_ids.add(pid)
                        unique_places.append(place)
            except Exception as e:
                if verbose:
                    print(f"  !! Grid ({lat:.3f}, {lng:.3f}) query '{query}' failed: {e}")
                continue

            time.sleep(0.3)  # light rate-limit between search calls

        if verbose and (i + 1) % 5 == 0:
            print(f"  ... {i + 1}/{len(grid)} grid points done, {len(unique_places)} unique cafes so far")

    if verbose:
        print(f"Grid search complete: {len(unique_places)} unique cafes found.")

    return unique_places


def get_place_details(place_id: str) -> dict:
    """
    Full details for one place: reviews (text) + photo references.
    """
    url = f"{PLACES_BASE}/places/{place_id}"
    headers = {
        "X-Goog-Api-Key": config.GOOGLE_PLACES_API_KEY,
        "X-Goog-FieldMask": (
            "id,displayName,location,formattedAddress,"
            "rating,userRatingCount,reviews,photos"
        ),
    }
    resp = httpx.get(url, headers=headers, timeout=30)
    resp.raise_for_status()
    return resp.json()


def fetch_photo_bytes(photo_name: str, max_width: int = 800) -> tuple[bytes, str]:
    """
    Downloads actual photo bytes for a given photo resource name
    (e.g. "places/ChIJ.../photos/AXXX..."), so we can send them to Claude's vision API.
    Returns (bytes, content_type) — Google serves a mix of JPEG and PNG, and Claude's
    vision API rejects a mismatched declared type, so we can't just assume JPEG.
    """
    url = f"{PLACES_BASE}/{photo_name}/media"
    params = {"maxWidthPx": max_width, "key": config.GOOGLE_PLACES_API_KEY}
    resp = httpx.get(url, params=params, timeout=30, follow_redirects=True)
    resp.raise_for_status()
    content_type = resp.headers.get("content-type", "image/jpeg").split(";")[0].strip()
    return resp.content, content_type


def photo_to_base64(photo_name: str) -> tuple[str, str]:
    """Returns (base64_data, media_type) — media_type is whatever Google actually served."""
    raw_bytes, content_type = fetch_photo_bytes(photo_name)
    return base64.standard_b64encode(raw_bytes).decode("utf-8"), content_type


_EXT_BY_MEDIA_TYPE = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/gif": "gif",
}


def save_photos_for_cafe(place_id: str, photo_names: list[str], max_photos: int = 5) -> list[str]:
    """
    Downloads up to max_photos for a cafe and saves them to disk under
    PHOTOS_DIR/<place_id>/<index>.<ext>. Returns the list of relative
    filenames (e.g. ["ChIJ.../0.jpg", "ChIJ.../1.png"]) for storage in
    Cafe.photo_files — these get served by the API's /static mount, so the
    live request path never touches Google (see Constraints.md).

    A single photo failing to download doesn't fail the whole cafe — it's
    just skipped, consistent with the pipeline's overall error-handling rule.
    """
    cafe_dir = PHOTOS_DIR / place_id
    cafe_dir.mkdir(parents=True, exist_ok=True)

    saved_filenames = []
    for i, photo_name in enumerate(photo_names[:max_photos]):
        try:
            raw_bytes, content_type = fetch_photo_bytes(photo_name)
            ext = _EXT_BY_MEDIA_TYPE.get(content_type, "jpg")
            filename = f"{i}.{ext}"
            (cafe_dir / filename).write_bytes(raw_bytes)
            saved_filenames.append(f"{place_id}/{filename}")
        except Exception:
            continue

    return saved_filenames
