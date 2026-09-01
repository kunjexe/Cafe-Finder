"""
Thin wrapper around the Google Places API (New).
Docs: https://developers.google.com/maps/documentation/places/web-service/overview

Only the fields we actually use are requested (via fieldMask) to keep cost down —
Places API bills per field group requested.
"""
import base64
import httpx

from . import config

PLACES_BASE = "https://places.googleapis.com/v1"


def search_cafes_in_berlin() -> list[dict]:
    """
    Text-search for cafes around Berlin. Returns raw Places API place summaries
    (place_id, name, lat/lng, rating, review count — but NOT full reviews/photos,
    those need a separate Details call per place).

    Note: a single searchText call returns at most 20 results. For real coverage
    of Berlin you'll want to tile the city into a grid of smaller searches and
    dedupe by place_id — left as a follow-up once this pipeline is proven end-to-end
    on a first batch.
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
        "textQuery": "aesthetic cafe in Berlin",
        "locationBias": {
            "circle": {
                "center": {
                    "latitude": config.BERLIN_CENTER_LAT,
                    "longitude": config.BERLIN_CENTER_LNG,
                },
                "radius": config.BERLIN_SEARCH_RADIUS_M,
            }
        },
    }
    resp = httpx.post(url, headers=headers, json=body, timeout=30)
    resp.raise_for_status()
    return resp.json().get("places", [])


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
