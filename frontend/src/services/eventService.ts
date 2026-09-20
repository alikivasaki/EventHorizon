import type { EventFilters, PaginatedEvents } from '@/types/types';
import { apiGet } from './api';

export function getEvents(filters: EventFilters = {}, signal?: AbortSignal) {
  return apiGet<PaginatedEvents>('/events', { params: { ...filters }, signal });
}
