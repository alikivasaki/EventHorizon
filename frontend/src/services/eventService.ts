import type {
  Event,
  EventCreatePayload,
  EventDetail,
  EventFilters,
  EventPayload,
  PaginatedEvents,
} from '@/types/types';
import { apiDelete, apiGet, apiPatchJson, apiPostJson } from './api';

const eventPath = (eventID: string) => `/events/${encodeURIComponent(eventID)}`;

export function getEvents(filters: EventFilters = {}, signal?: AbortSignal) {
  return apiGet<PaginatedEvents>('/events', { params: { ...filters }, signal });
}

export function getEvent(eventID: string, signal?: AbortSignal) {
  return apiGet<EventDetail>(eventPath(eventID), { signal });
}

// Οι εκδηλώσεις του συνδεδεμένου χρήστη ως διοργανωτή (όλες οι καταστάσεις)
export function getMyEvents(signal?: AbortSignal) {
  return apiGet<Event[]>('/events/mine', { signal });
}

export function createEvent(payload: EventCreatePayload) {
  return apiPostJson<Event>('/events', payload);
}

export function updateEvent(eventID: string, payload: Partial<EventPayload>) {
  return apiPatchJson<Event>(eventPath(eventID), payload);
}

export function deleteEvent(eventID: string) {
  return apiDelete(eventPath(eventID));
}

export function publishEvent(eventID: string) {
  return apiPostJson<Event>(`${eventPath(eventID)}/publish`, {});
}

// Το προαιρετικό μήνυμα προστίθεται στην ειδοποίηση που παίρνουν όσοι έχουν κράτηση
export function cancelEvent(eventID: string, message?: string) {
  return apiPostJson<Event>(`${eventPath(eventID)}/cancel`, message?.trim() ? { message: message.trim() } : {});
}
