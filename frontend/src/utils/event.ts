import type { Event } from '@/types/types';

// DD/MM, π.χ. 12/07
export function formatEventDate(iso: string | null): string {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('el-GR', { day: '2-digit', month: '2-digit' });
}

// "Venue, City" με ό,τι από τα δύο υπάρχει
export function formatEventPlace(event: Pick<Event, 'venue' | 'city'>): string {
  return [event.venue, event.city].filter(Boolean).join(', ');
}
