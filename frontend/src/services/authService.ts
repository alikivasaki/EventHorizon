import type {
  AvailabilityRequest,
  AvailabilityResponse,
  RegisterPayload,
  RegisterResponse,
  TokenResponse,
} from '@/types/types';
import { apiPostForm, apiPostJson } from './api';

// Το backend δέχεται form-urlencoded (OAuth2PasswordRequestForm), όχι JSON
export function login(username: string, password: string) {
  return apiPostForm<TokenResponse>('/auth/login', { username, password });
}

export function register(payload: RegisterPayload) {
  return apiPostJson<RegisterResponse>('/auth/register', payload);
}

// Live έλεγχος: το email πηγαίνει στο body (όχι στο URL) ώστε να μην καταγράφεται στα logs
export function checkAvailability(request: AvailabilityRequest, signal?: AbortSignal) {
  return apiPostJson<AvailabilityResponse>('/auth/availability', request, { signal });
}
