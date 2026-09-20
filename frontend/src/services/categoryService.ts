import type { Category } from '@/types/types';
import { apiGet } from './api';

export function getCategories(signal?: AbortSignal) {
  return apiGet<Category[]>('/categories', { signal });
}
