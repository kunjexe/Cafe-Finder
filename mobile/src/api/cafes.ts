import { API_BASE_URL } from '../config';
import type { CafeSummary, CafeDetail } from '../types';

export class ApiError extends Error {}

async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    throw new ApiError(`Request failed: ${res.status} ${res.statusText}`);
  }
  return res.json() as Promise<T>;
}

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
