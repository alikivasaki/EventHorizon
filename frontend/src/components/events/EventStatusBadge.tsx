import { cn } from '@/lib/utils';
import type { EventStatus } from '@/types/types';
import { EVENT_STATUS_LABELS } from './status';

const STYLES: Record<EventStatus, string> = {
  DRAFT: 'bg-muted text-muted-foreground',
  PUBLISHED: 'bg-chart-3/15 text-chart-3',
  COMPLETED: 'bg-secondary text-secondary-foreground',
  CANCELLED: 'bg-destructive/15 text-destructive',
};

export function EventStatusBadge({ status }: { status: EventStatus | null }) {
  if (!status) return null;
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap',
        STYLES[status]
      )}
    >
      {EVENT_STATUS_LABELS[status]}
    </span>
  );
}
