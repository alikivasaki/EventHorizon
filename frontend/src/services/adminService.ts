import type {
  AdminUserDetails,
  ExportFormat,
  AllUsersResponse,
  NewCategoryResponse,
  OnBoardingStatusResponse,
} from '@/types/types';
import { apiGet, apiGetFile, apiPatchJson, apiPostJson } from './api';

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

export interface ExportOptions {
  format: ExportFormat;
  /** Αν οριστεί, εξάγονται μόνο οι εκδηλώσεις αυτού του χρήστη */
  username?: string;
  includeDrafts?: boolean;
}

// Εξαγωγή εκδηλώσεων σε XML (κατά το DTD της εκφώνησης) ή JSON
export function exportEvents({ format, username, includeDrafts }: ExportOptions) {
  return apiGetFile('/admin/export/events', {
    params: {
      format,
      scope: username ? 'user' : 'all',
      username,
      include_drafts: includeDrafts ? 'true' : undefined,
    },
  });
}
