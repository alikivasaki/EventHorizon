import type { TicketTypeAdmin, TicketTypePayload } from '@/types/types';
import { apiDelete, apiGet, apiPatchJson, apiPostJson } from './api';

const base = (eventID: string) => `/events/${encodeURIComponent(eventID)}/ticket-types`;

export function getTicketTypes(eventID: string, signal?: AbortSignal) {
  return apiGet<TicketTypeAdmin[]>(base(eventID), { signal });
}

export function createTicketType(eventID: string, payload: TicketTypePayload) {
  return apiPostJson<TicketTypeAdmin>(base(eventID), payload);
}

export function updateTicketType(
  eventID: string,
  ticketTypeID: string,
  payload: Partial<TicketTypePayload>
) {
  return apiPatchJson<TicketTypeAdmin>(`${base(eventID)}/${encodeURIComponent(ticketTypeID)}`, payload);
}

export function deleteTicketType(eventID: string, ticketTypeID: string) {
  return apiDelete(`${base(eventID)}/${encodeURIComponent(ticketTypeID)}`);
}
