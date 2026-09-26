import type { EditProfilePayload, EditProfileResponse, UserProfile } from '@/types/types';
import { apiGet, apiPatchJson } from './api';

// GET /users/my-profile
export function getMyProfile(signal?: AbortSignal) {
  return apiGet<UserProfile>('/users/my-profile', { signal });
}

// PATCH /users/my-profile: αλλάζει μόνο τα πεδία που περιέχονται στο payload
export function updateMyProfile(payload: EditProfilePayload) {
  return apiPatchJson<EditProfileResponse>('/users/my-profile', payload);
}
