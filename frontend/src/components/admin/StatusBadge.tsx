import type { OnBoardingStatus } from '@/types/types';
import { cn } from '@/lib/utils';
import { STATUS_LABELS } from './status';

const STATUS_STYLES: Record<OnBoardingStatus, string> = {
  PENDING: 'bg-primary/15 text-primary',
  APPROVED: 'bg-chart-3/15 text-chart-3',
  REJECTED: 'bg-destructive/15 text-destructive',
};

export function StatusBadge({ status }: { status: OnBoardingStatus }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap',
        STATUS_STYLES[status]
      )}
    >
      {STATUS_LABELS[status]}
    </span>
  );
}
