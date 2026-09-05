import { API_BASE_URL } from '../config';
import type { CafeSummary, CafeDetail } from '../types';

export class ApiError extends Error {}

async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    throw new ApiError(`Request failed: ${res.status} ${res.statusText}`);
  }
  return res.json() as Promise<T>;
}

// --- Cafes (Phase 1, unchanged) ---

export async function fetchNearbyCafes(
  lat: number,
  lng: number,
  radiusKm: number = 5,
): Promise<CafeSummary[]> {
  const url = `${API_BASE_URL}/cafes?lat=${lat}&lng=${lng}&radius_km=${radiusKm}`;
  const res = await fetch(url);
  return handleResponse<CafeSummary[]>(res);
}

export async function fetchCafeDetail(placeId: string): Promise<CafeDetail> {
  const url = `${API_BASE_URL}/cafes/${encodeURIComponent(placeId)}`;
  const res = await fetch(url);
  return handleResponse<CafeDetail>(res);
}

// --- Auth (Phase 2) ---

export interface AuthResult {
  access_token: string;
  user: {
    id: string;
    email: string | null;
    name: string | null;
    auth_provider: string;
  };
}

export async function loginWithGoogle(idToken: string): Promise<AuthResult> {
  const res = await fetch(`${API_BASE_URL}/auth/google`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token: idToken }),
  });
  return handleResponse<AuthResult>(res);
}

export async function loginWithApple(identityToken: string): Promise<AuthResult> {
  const res = await fetch(`${API_BASE_URL}/auth/apple`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token: identityToken }),
  });
  return handleResponse<AuthResult>(res);
}

export async function fetchMe(token: string): Promise<AuthResult['user']> {
  const res = await fetch(`${API_BASE_URL}/auth/me`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return handleResponse<AuthResult['user']>(res);
}

// --- Collections (Phase 2) ---

export interface CollectionOut {
  id: string;
  name: string;
  emoji: string | null;
  created_at: string;
  cafe_count: number;
}

export interface CollectionDetail {
  id: string;
  name: string;
  emoji: string | null;
  created_at: string;
  cafes: CafeSummary[];
}

function authHeaders(token: string) {
  return {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };
}

export async function fetchCollections(token: string): Promise<CollectionOut[]> {
  const res = await fetch(`${API_BASE_URL}/collections`, {
    headers: authHeaders(token),
  });
  return handleResponse<CollectionOut[]>(res);
}

export async function createCollection(
  token: string,
  name: string,
  emoji: string = '☕',
): Promise<CollectionOut> {
  const res = await fetch(`${API_BASE_URL}/collections`, {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify({ name, emoji }),
  });
  return handleResponse<CollectionOut>(res);
}

export async function fetchCollectionDetail(
  token: string,
  collectionId: string,
): Promise<CollectionDetail> {
  const res = await fetch(`${API_BASE_URL}/collections/${collectionId}`, {
    headers: authHeaders(token),
  });
  return handleResponse<CollectionDetail>(res);
}

export async function deleteCollection(token: string, collectionId: string): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/collections/${collectionId}`, {
    method: 'DELETE',
    headers: authHeaders(token),
  });
  if (!res.ok) throw new ApiError(`Delete failed: ${res.status}`);
}

export async function addCafeToCollection(
  token: string,
  collectionId: string,
  placeId: string,
): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/collections/${collectionId}/cafes/${placeId}`, {
    method: 'POST',
    headers: authHeaders(token),
  });
  if (!res.ok && res.status !== 409) {
    throw new ApiError(`Add failed: ${res.status}`);
  }
}

export async function removeCafeFromCollection(
  token: string,
  collectionId: string,
  placeId: string,
): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/collections/${collectionId}/cafes/${placeId}`, {
    method: 'DELETE',
    headers: authHeaders(token),
  });
  if (!res.ok) throw new ApiError(`Remove failed: ${res.status}`);
}
