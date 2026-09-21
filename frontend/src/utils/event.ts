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

const dateFormat = new Intl.DateTimeFormat('el-GR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});
const timeFormat = new Intl.DateTimeFormat('el-GR', { hour: '2-digit', minute: '2-digit' });

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

// "Παρασκευή 9 Οκτωβρίου 2026 · 21:30 – 00:30"
export function formatEventWhen(startISO: string | null, endISO: string | null): string {
  if (!startISO) return '';
  const start = new Date(startISO);
  let text = `${capitalize(dateFormat.format(start))} · ${timeFormat.format(start)}`;
  if (endISO) {
    const end = new Date(endISO);
    const sameDay = start.toDateString() === end.toDateString();
    text += sameDay
      ? ` – ${timeFormat.format(end)}`
      : ` – ${capitalize(dateFormat.format(end))}, ${timeFormat.format(end)}`;
  }
  return text;
}

// "Οδός 1, Πόλη, Χώρα" με ό,τι υπάρχει
export function formatEventAddress(event: Pick<Event, 'address' | 'city' | 'country'>): string {
  return [event.address, event.city, event.country].filter(Boolean).join(', ');
}

export function formatPrice(price: number | null): string {
  if (price === null) return '';
  if (price === 0) return 'Δωρεάν';
  return price.toLocaleString('el-GR', { style: 'currency', currency: 'EUR' });
}
