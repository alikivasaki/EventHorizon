import type { Booking } from '@/types/types';
import { apiGet, apiPostJson } from './api';

export function createBooking(eventID: string, ticketTypeID: string, numberOfTickets: number) {
  return apiPostJson<Booking>(`/events/${encodeURIComponent(eventID)}/bookings`, {
    ticketTypeID,
    numberOfTickets,
  });
}

export function getMyBookings(signal?: AbortSignal) {
  return apiGet<Booking[]>('/bookings/mine', { signal });
}

// Οι κρατήσεις μιας εκδήλωσης (μόνο για τον διοργανωτή της)
export function getEventBookings(eventID: string, signal?: AbortSignal) {
  return apiGet<Booking[]>(`/events/${encodeURIComponent(eventID)}/bookings`, { signal });
}
