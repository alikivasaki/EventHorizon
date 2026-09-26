import type { EventMedia } from '@/types/types';
import { apiDelete, apiGet, apiPostFormData } from './api';

const base = (eventID: string) => `/events/${encodeURIComponent(eventID)}/media`;

export function getEventMedia(eventID: string, signal?: AbortSignal) {
  return apiGet<EventMedia[]>(base(eventID), { signal });
}

export function uploadEventPhoto(eventID: string, file: File) {
  const data = new FormData();
  data.append('file', file);
  return apiPostFormData<EventMedia>(base(eventID), data);
}

export function deleteEventPhoto(eventID: string, mediaID: string) {
  return apiDelete(`${base(eventID)}/${encodeURIComponent(mediaID)}`);
}
