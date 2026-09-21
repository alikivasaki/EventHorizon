import type { OnBoardingStatus } from '@/types/types';

export const STATUS_LABELS: Record<OnBoardingStatus, string> = {
  PENDING: 'Σε αναμονή',
  APPROVED: 'Εγκεκριμένος',
  REJECTED: 'Απορρίφθηκε',
};
