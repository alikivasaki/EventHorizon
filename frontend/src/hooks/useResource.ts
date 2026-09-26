import { useCallback, useEffect, useRef, useState } from 'react';

interface ResourceState<T> {
  data?: T;
  error?: Error;
  loaded: boolean;
}

/**
 * Φορτώνει δεδομένα όταν αλλάζει το `key` και επιτρέπει επαναφόρτωση με `reload()`.
 * Σε αντίθεση με το useAsyncData, κατά την επαναφόρτωση κρατά τα παλιά δεδομένα (χωρίς skeleton),
 * ώστε η σελίδα να μην "αναβοσβήνει" μετά από κάθε ενέργεια του χρήστη.
 */
export function useResource<T>(key: string, fetcher: (signal: AbortSignal) => Promise<T>) {
  const [state, setState] = useState<ResourceState<T> & { key: string }>({ key, loaded: false });
  const [version, setVersion] = useState(0);
  const fetcherRef = useRef(fetcher);

  useEffect(() => {
    fetcherRef.current = fetcher;
  });

  useEffect(() => {
    const controller = new AbortController();
    fetcherRef.current(controller.signal).then(
      (data) => setState({ key, data, loaded: true }),
      (error: Error) => {
        if (!controller.signal.aborted) setState({ key, error, loaded: true });
      }
    );
    return () => controller.abort();
  }, [key, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);

  // Τα δεδομένα ενός άλλου key δεν εμφανίζονται ποτέ
  const isCurrent = state.key === key;
  return {
    data: isCurrent ? state.data : undefined,
    error: isCurrent ? state.error : undefined,
    isLoading: !isCurrent || !state.loaded,
    reload,
  };
}
