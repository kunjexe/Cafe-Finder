// Mirrors backend/app/schemas.py — keep these in sync manually for now.
// (Phase 2+ candidate: generate this from the OpenAPI schema FastAPI already provides at /openapi.json)

export interface CafeSummary {
  place_id: string;
  name: string;
  lat: number;
  lng: number;
  score: number | null;
}

export interface CafeDetail {
  place_id: string;
  name: string;
  lat: number;
  lng: number;
  address: string | null;
  score: number | null;
  blurb: string | null;
  photo_refs: string[] | null;
  last_scored_at: string | null;
  google_rating: number | null;
  google_review_count: number | null;
}

export type RootStackParamList = {
  Map: undefined;
  Detail: { placeId: string };
};
