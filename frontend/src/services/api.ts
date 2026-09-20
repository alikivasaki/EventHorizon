import { getStoredToken } from '@/utils/token';

// Το Caddy κάνει proxy το /api/* στο FastAPI (βλ. Caddyfile).
const API_BASE = import.meta.env.VITE_API_URL ?? '/api';

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

type QueryParams = Record<string, string | number | undefined>;

interface RequestOptions {
  params?: QueryParams;
  signal?: AbortSignal;
}

export async function apiGet<T>(path: string, { params, signal }: RequestOptions = {}): Promise<T> {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params ?? {})) {
    if (value !== undefined && value !== '') query.set(key, String(value));
  }
  const url = `${API_BASE}${path}${query.size ? `?${query}` : ''}`;

  // Το token επισυνάπτεται αν υπάρχει. Τα public endpoints το αγνοούν.
  const token = getStoredToken();
  const response = await fetch(url, {
    signal,
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });

  if (!response.ok) {
    // Το FastAPI επιστρέφει { detail: "..." } στα σφάλματα
    const body = await response.json().catch(() => null);
    throw new ApiError(response.status, body?.detail ?? response.statusText);
  }
  return response.json() as Promise<T>;
}
