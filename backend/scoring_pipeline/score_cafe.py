"""
Turns raw Google Places data (reviews + photos) into a combined
1-10 "aesthetic + food quality" score plus a one-line blurb, via Claude's vision.

Design note (see docs/superpowers/specs/2026-09-01-cafe-finder-phase1-design.md
Section 6, Error Handling): if photos or reviews are missing, we still score —
just with a note that confidence is lower — rather than skipping the cafe.
"""
import json
import anthropic

from . import config
from .google_places import photo_to_base64

_client = anthropic.Anthropic(api_key=config.ANTHROPIC_API_KEY)

MAX_PHOTOS = 3          # keep vision cost/latency bounded per cafe
MAX_REVIEW_CHARS = 3000  # truncate very long review dumps

SYSTEM_PROMPT = """You are scoring cafes for an app that helps people find cafes that are \
genuinely aesthetic (nice-looking, atmospheric, "instagrammable" in a real way, not just \
generic) AND have great food/drinks — not just cafes with high star ratings.

You will be given review excerpts and, when available, photos of the cafe.

Respond with ONLY a JSON object, no other text, in this exact shape:
{"score": <integer 1-10>, "blurb": "<one sentence, under 20 words, on why it scored this way>", "confidence": "high"|"medium"|"low"}

Scoring guidance:
- 8-10: reviewers and photos clearly show a distinctive, well-designed space AND food/drinks \
that people specifically praise (not just "good coffee" but actual enthusiasm).
- 5-7: pleasant but fairly ordinary — decent food, unremarkable decor, or vice versa.
- 1-4: reviews/photos suggest a generic or purely functional space, or food complaints outweigh praise.
- If photos are missing, rely on review descriptions of the space and set confidence to "medium" or "low".
- If reviews are sparse or missing, rely more on rating/photos and lower confidence accordingly.
- Be honest and differentiate — most cafes should NOT score 9-10. Reserve that for cafes reviewers \
describe with real enthusiasm about both look and food."""


def _build_review_text(reviews: list[dict]) -> str:
    if not reviews:
        return "(no reviews available)"
    parts = []
    for r in reviews:
        text = (r.get("text", {}) or {}).get("text", "")
        rating = r.get("rating", "?")
        if text:
            parts.append(f"[{rating}\u2605] {text}")
    joined = "\n".join(parts)
    return joined[:MAX_REVIEW_CHARS] if joined else "(no review text available)"


def score_cafe(place_details: dict) -> dict:
    """
    place_details: raw dict from google_places.get_place_details()
    Returns: {"score": int, "blurb": str, "confidence": str}
    Raises on unrecoverable API errors — caller (persist.py's pipeline loop)
    is responsible for catching and skipping per the design's error handling rules.
    """
    review_text = _build_review_text(place_details.get("reviews", []))

    photos = place_details.get("photos", [])[:MAX_PHOTOS]
    content = [{"type": "text", "text": f"Reviews for this cafe:\n\n{review_text}"}]

    for photo in photos:
        photo_name = photo.get("name")
        if not photo_name:
            continue
        try:
            b64, media_type = photo_to_base64(photo_name)
            if media_type not in ("image/jpeg", "image/png", "image/gif", "image/webp"):
                # Claude's vision API only accepts these four types — skip anything else
                continue
            content.append({
                "type": "image",
                "source": {"type": "base64", "media_type": media_type, "data": b64},
            })
        except Exception:
            # A single bad photo shouldn't kill the whole scoring call — skip it.
            continue

    if not photos:
        content.append({"type": "text", "text": "(no photos available for this cafe)"})

    response = _client.messages.create(
        model=config.CLAUDE_MODEL,
        max_tokens=300,
        system=SYSTEM_PROMPT,
        messages=[{"role": "user", "content": content}],
    )

    raw_text = response.content[0].text.strip()
    # Models occasionally wrap JSON in ```json fences despite instructions — strip defensively.
    raw_text = raw_text.removeprefix("```json").removeprefix("```").removesuffix("```").strip()

    parsed = json.loads(raw_text)
    return {
        "score": float(parsed["score"]),
        "blurb": parsed["blurb"],
        "confidence": parsed.get("confidence", "medium"),
    }
