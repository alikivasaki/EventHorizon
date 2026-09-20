import type { Event } from '@/types/types';
import { apiGet } from './api';

// Το GET /recommendations δεν έχει υλοποιηθεί ακόμα στο backend (404).
// Όταν φτιαχτεί, αν το response shape διαφέρει, αρκεί να προσαρμοστεί μόνο εδώ.
export async function getRecommendations(signal?: AbortSignal): Promise<Event[]> {
  const data = await apiGet<Event[] | { items: Event[] }>('/recommendations', { signal });
  return Array.isArray(data) ? data : data.items;
}
