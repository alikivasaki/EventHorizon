import type { UserProfile } from '@/types/types';
import { apiGet } from './api';

export function getMyProfile(signal?: AbortSignal) {
  return apiGet<UserProfile>('/users/my-profile', { signal });
}
