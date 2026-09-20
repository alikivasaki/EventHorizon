import type { RegisterPayload, RegisterResponse, TokenResponse } from '@/types/types';
import { apiPostForm, apiPostJson } from './api';

// Το backend δέχεται form-urlencoded (OAuth2PasswordRequestForm), όχι JSON
export function login(username: string, password: string) {
  return apiPostForm<TokenResponse>('/auth/login', { username, password });
}

export function register(payload: RegisterPayload) {
  return apiPostJson<RegisterResponse>('/auth/register', payload);
}
