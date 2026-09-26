import type { EventStatus } from '@/types/types';

export const EVENT_STATUS_LABELS: Record<EventStatus, string> = {
  DRAFT: 'Πρόχειρη',
  PUBLISHED: 'Δημοσιευμένη',
  COMPLETED: 'Ολοκληρώθηκε',
  CANCELLED: 'Ακυρώθηκε',
};
