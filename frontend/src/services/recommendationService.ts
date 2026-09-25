import type { Event } from '@/types/types';
import { apiGet } from './api';

// GET /recommendations: εξατομικευμένες προτάσεις (BMF) ή δημοφιλή events για νέους χρήστες.
// Όταν φτιαχτεί, αν το response shape διαφέρει, αρκεί να προσαρμοστεί μόνο εδώ.
export async function getRecommendations(signal?: AbortSignal): Promise<Event[]> {
  const data = await apiGet<Event[] | { items: Event[] }>('/recommendations', { signal });
  return Array.isArray(data) ? data : data.items;
}
