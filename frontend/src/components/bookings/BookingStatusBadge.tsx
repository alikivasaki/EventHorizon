import { cn } from '@/lib/utils';
import type { BookingStatus } from '@/types/types';
import { BOOKING_STATUS_LABELS, BOOKING_STATUS_STYLES } from './status';

export function BookingStatusBadge({ status }: { status: BookingStatus }) {
  return (
    <span
      className={cn(
        'inline-flex rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap',
        BOOKING_STATUS_STYLES[status]
      )}
    >
      {BOOKING_STATUS_LABELS[status]}
    </span>
  );
}
