import type { EventDetail, EventFilters, PaginatedEvents } from '@/types/types';
import { apiGet } from './api';

export function getEvents(filters: EventFilters = {}, signal?: AbortSignal) {
  return apiGet<PaginatedEvents>('/events', { params: { ...filters }, signal });
}

export function getEvent(eventID: string, signal?: AbortSignal) {
  return apiGet<EventDetail>(`/events/${encodeURIComponent(eventID)}`, { signal });
}
