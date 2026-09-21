import { getStoredToken } from '@/utils/token';

// Το Caddy κάνει proxy το /api/* στο FastAPI (βλ. Caddyfile).
const API_BASE = import.meta.env.VITE_API_URL ?? '/api';

export class ApiError extends Error {
  status: number;
  // Το ακατέργαστο `detail` του FastAPI (πίνακας στα 422 validation errors)
  detail: unknown;

  constructor(status: number, message: string, detail?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.detail = detail;
  }
}

type QueryParams = Record<string, string | number | undefined>;

interface RequestOptions {
  params?: QueryParams;
  signal?: AbortSignal;
}

interface BodyRequestOptions {
  signal?: AbortSignal;
}

async function request<T>(
  method: 'GET' | 'POST' | 'PATCH',
  path: string,
  { params, body, signal }: RequestOptions & { body?: BodyInit },
  contentType?: string
): Promise<T> {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params ?? {})) {
    if (value !== undefined && value !== '') query.set(key, String(value));
  }
  const url = `${API_BASE}${path}${query.size ? `?${query}` : ''}`;

  // Το token επισυνάπτεται αν υπάρχει. Τα public endpoints το αγνοούν.
  const headers: Record<string, string> = {};
  const token = getStoredToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (contentType) headers['Content-Type'] = contentType;

  const response = await fetch(url, { method, headers, body, signal });

  if (!response.ok) {
    // Το FastAPI επιστρέφει { detail: "..." } στα σφάλματα (πίνακας στα 422 validation errors)
    const data = await response.json().catch(() => null);
    const detail = typeof data?.detail === 'string' ? data.detail : response.statusText;
    throw new ApiError(response.status, detail, data?.detail);
  }
  return response.json() as Promise<T>;
}

export function apiGet<T>(path: string, options: RequestOptions = {}) {
  return request<T>('GET', path, options);
}

export function apiPostJson<T>(path: string, data: unknown, { signal }: BodyRequestOptions = {}) {
  return request<T>('POST', path, { body: JSON.stringify(data), signal }, 'application/json');
}

export function apiPatchJson<T>(path: string, data: unknown, { signal }: BodyRequestOptions = {}) {
  return request<T>('PATCH', path, { body: JSON.stringify(data), signal }, 'application/json');
}

// Για endpoints με OAuth2PasswordRequestForm (π.χ. /auth/login)
export function apiPostForm<T>(
  path: string,
  fields: Record<string, string>,
  { signal }: BodyRequestOptions = {}
) {
  return request<T>('POST', path, { body: new URLSearchParams(fields), signal });
}
