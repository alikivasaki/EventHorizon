import { useEffect, useRef, useState } from 'react';

interface AsyncState<T> {
  key: string | null;
  data?: T;
  error?: Error;
}

/**
 * Φορτώνει δεδομένα όταν αλλάζει το `key`. Με `key = null` δεν κάνει fetch.
 * Το `fetcher` δεν χρειάζεται να είναι memoized, μετράει μόνο το `key`.
 */
export function useAsyncData<T>(
  key: string | null,
  fetcher: (signal: AbortSignal) => Promise<T>
) {
  const [state, setState] = useState<AsyncState<T>>({ key: null });
  const fetcherRef = useRef(fetcher);

  useEffect(() => {
    fetcherRef.current = fetcher;
  });

  useEffect(() => {
    if (key === null) return;
    const controller = new AbortController();
    fetcherRef.current(controller.signal).then(
      (data) => setState({ key, data }),
      (error: Error) => {
        if (!controller.signal.aborted) setState({ key, error });
      }
    );
    return () => controller.abort();
  }, [key]);

  // Το αποτέλεσμα ισχύει μόνο αν αντιστοιχεί στο τρέχον key
  const settled = state.key === key;
  return {
    data: settled ? state.data : undefined,
    error: settled ? state.error : undefined,
    isLoading: key !== null && !settled,
  };
}
