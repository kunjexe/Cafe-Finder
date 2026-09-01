"""
Loads config from environment / .env file.
Never commit real values — see .env.example for the template.
"""
import os
from dotenv import load_dotenv

load_dotenv()

GOOGLE_PLACES_API_KEY = os.getenv("GOOGLE_PLACES_API_KEY")
ANTHROPIC_API_KEY = os.getenv("ANTHROPIC_API_KEY")

# Model used for scoring — vision-capable, needed to judge photos.
CLAUDE_MODEL = os.getenv("CLAUDE_MODEL", "claude-sonnet-5")

# Berlin bounding search center + radius for the initial cafe sweep.
BERLIN_CENTER_LAT = 52.5200
BERLIN_CENTER_LNG = 13.4050
BERLIN_SEARCH_RADIUS_M = 15000  # covers central Berlin; widen later if needed

# Re-score a cafe if it hasn't been scored in this many days
RESCORE_AFTER_DAYS = 30


def require_keys():
    """Call this before running the pipeline for real — fails fast with a clear message."""
    missing = []
    if not GOOGLE_PLACES_API_KEY:
        missing.append("GOOGLE_PLACES_API_KEY")
    if not ANTHROPIC_API_KEY:
        missing.append("ANTHROPIC_API_KEY")
    if missing:
        raise RuntimeError(
            f"Missing required env vars: {', '.join(missing)}. "
            f"Copy .env.example to .env and fill them in."
        )
