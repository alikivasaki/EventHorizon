import { useCallback, useEffect, useRef, useState } from 'react';
import { checkAvailability } from '@/services/authService';
import { validateUsername } from '@/utils/validation';
import { useAsyncData } from './useAsyncData';
import { useDebouncedValue } from './useDebouncedValue';

// idle: δεν ελέγχεται (άκυρο τοπικά) · invalid: ο server δεν δέχεται την τιμή (422)
// unknown: ο έλεγχος απέτυχε (δεν μπλοκάρουμε τον χρήστη, το τελικό 409 θα το πιάσει)
export type AvailabilityStatus =
  'idle' | 'checking' | 'available' | 'taken' | 'invalid' | 'unknown';

// Αν ο live έλεγχος αποτύχει (π.χ. στιγμιαίο πρόβλημα δικτύου), ξαναδοκιμάζει μόνος του
const MAX_AUTO_RETRIES = 2;

interface ForcedCheck {
  username: string;
  status: AvailabilityStatus;
}

/**
 * Έλεγχος username. Το `status` ενημερώνεται live (όταν ο χρήστης σταματήσει να πληκτρολογεί).
 * Το `check()` δίνει οριστική απάντηση: αν ο live έλεγχος δεν έχει τελειώσει ή απέτυχε, ρωτά
 * τον server τώρα, ώστε το "Συνέχεια" να μη χρειάζεται να μαντεύει.
 *
 * `ownUsername`: το τρέχον username ενός ήδη εγγεγραμμένου χρήστη (προφίλ). Δεν ελέγχεται, γιατί ο server
 * θα το έβρισκε πιασμένο από τον ίδιο.
 */
export function useUsernameAvailability(username: string, ownUsername?: string) {
  const current = username.trim();
  const isOwn = current === ownUsername;
  const debounced = useDebouncedValue(current, 500);
  const isCheckable = validateUsername(debounced) === undefined && debounced !== ownUsername;
  const requestRef = useRef<AbortController | null>(null);
  const [forced, setForced] = useState<ForcedCheck | null>(null);
  const [retries, setRetries] = useState({ username: '', count: 0 });
  // Οι επαναλήψεις ισχύουν μόνο για το username που ελέγχεται τώρα
  const attempt = retries.username === debounced ? retries.count : 0;

  useEffect(() => () => requestRef.current?.abort(), []);

  const { data, error, isLoading } = useAsyncData(
    isCheckable ? `username-available:${debounced}:${attempt}` : null,
    (signal) => checkAvailability({ username: debounced }, signal)
  );

  let liveStatus: AvailabilityStatus;
  if (isOwn || validateUsername(current) !== undefined) liveStatus = 'idle';
  // Το αποτέλεσμα ισχύει μόνο για την τιμή που ελέγχθηκε, όχι για ό,τι πληκτρολογήθηκε μετά
  else if (current !== debounced || isLoading) liveStatus = 'checking';
  else if (error) liveStatus = attempt < MAX_AUTO_RETRIES ? 'checking' : 'unknown';
  else if (data?.username === true) liveStatus = 'available';
  else if (data?.username === false) liveStatus = 'taken';
  else liveStatus = 'unknown';

  const retry = useCallback(
    () => setRetries({ username: debounced, count: attempt + 1 }),
    [debounced, attempt]
  );

  useEffect(() => {
    if (!error) return;
    console.warn('Username availability check failed', error);
    if (attempt >= MAX_AUTO_RETRIES) return;
    const timer = setTimeout(retry, 1000 * (attempt + 1));
    return () => clearTimeout(timer);
  }, [error, attempt, retry]);

  const isConclusive = liveStatus === 'available' || liveStatus === 'taken';
  const status = !isConclusive && forced?.username === current ? forced.status : liveStatus;

  const check = useCallback(async (): Promise<AvailabilityStatus> => {
    if (isOwn || validateUsername(current) !== undefined) return 'idle';
    if (isConclusive) return liveStatus;

    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;
    setForced({ username: current, status: 'checking' });
    try {
      const response = await checkAvailability({ username: current }, controller.signal);
      const next: AvailabilityStatus = response.username === false ? 'taken' : 'available';
      setForced({ username: current, status: next });
      return next;
    } catch {
      if (controller.signal.aborted) return 'unknown';
      setForced({ username: current, status: 'unknown' });
      return 'unknown';
    }
  }, [current, isOwn, isConclusive, liveStatus]);

  return { status, check, retry };
}
