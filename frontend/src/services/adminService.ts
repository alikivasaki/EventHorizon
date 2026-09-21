import type {
  AdminUserDetails,
  AllUsersResponse,
  NewCategoryResponse,
  OnBoardingStatusResponse,
} from '@/types/types';
import { apiGet, apiPatchJson, apiPostJson } from './api';

export function getAdminUsers(signal?: AbortSignal) {
  return apiGet<AllUsersResponse>('/admin/users', { signal });
}

export function getAdminUser(userID: string, signal?: AbortSignal) {
  return apiGet<AdminUserDetails>(`/admin/users/${encodeURIComponent(userID)}`, { signal });
}

export function setOnBoardingStatus(userID: string, approved: boolean) {
  return apiPatchJson<OnBoardingStatusResponse>(
    `/admin/users/${encodeURIComponent(userID)}/onBoarding-status`,
    { approved }
  );
}

export function createCategory(name: string) {
  return apiPostJson<NewCategoryResponse>('/admin/new-category', { name });
}
