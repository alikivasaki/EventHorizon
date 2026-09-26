import type { BookingStatus } from '@/types/types';

export const BOOKING_STATUS_LABELS: Record<BookingStatus, string> = {
  PENDING: 'Σε αναμονή',
  CONFIRMED: 'Επιβεβαιωμένη',
  CANCELLED: 'Ακυρωμένη',
};

export const BOOKING_STATUS_STYLES: Record<BookingStatus, string> = {
  PENDING: 'bg-primary/15 text-primary',
  CONFIRMED: 'bg-chart-3/15 text-chart-3',
  CANCELLED: 'bg-destructive/15 text-destructive',
};
