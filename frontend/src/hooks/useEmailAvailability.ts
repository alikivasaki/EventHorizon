import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError } from '@/services/api';
import { checkAvailability } from '@/services/authService';
import { validateEmail } from '@/utils/validation';
import type { AvailabilityStatus } from './useUsernameAvailability';

interface EmailCheck {
  email: string;
  status: AvailabilityStatus;
}

/**
 * Έλεγχος email στο blur και στο "Συνέχεια" (όχι ανά πλήκτρο: πιο ευαίσθητο δεδομένο).
 * Το `check` επιστρέφει το αποτέλεσμα, ώστε ο καλών να αποφασίσει αν θα προχωρήσει.
 */
export function useEmailAvailability(email: string) {
  const current = email.trim();
  const [result, setResult] = useState<EmailCheck | null>(null);
  const requestRef = useRef<AbortController | null>(null);

  useEffect(() => () => requestRef.current?.abort(), []);

  // Το αποτέλεσμα ισχύει μόνο για το email που ελέγχθηκε
  const status: AvailabilityStatus = result?.email === current ? result.status : 'idle';

  const check = useCallback(async (): Promise<AvailabilityStatus> => {
    if (validateEmail(current) !== undefined) return 'idle';
    // Έχει ήδη ελεγχθεί αυτό το email: δεν ξαναρωτάμε (εκτός αν απέτυχε ο έλεγχος)
    if (
      result?.email === current &&
      (result.status === 'available' || result.status === 'taken' || result.status === 'invalid')
    ) {
      return result.status;
    }

    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;
    setResult({ email: current, status: 'checking' });
    try {
      const response = await checkAvailability({ email: current }, controller.signal);
      const next: AvailabilityStatus = response.email === false ? 'taken' : 'available';
      setResult({ email: current, status: next });
      return next;
    } catch (error) {
      if (controller.signal.aborted) return 'unknown';
      // 422: το backend (EmailStr) δεν δέχεται τη διεύθυνση, π.χ. name@site.test ή name@site.local
      const next: AvailabilityStatus =
        error instanceof ApiError && error.status === 422 ? 'invalid' : 'unknown';
      setResult({ email: current, status: next });
      return next;
    }
  }, [current, result]);

  return { status, check };
}
