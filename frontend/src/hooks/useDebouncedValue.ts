import { useEffect, useState } from 'react';

// Επιστρέφει την τιμή μόνο αφού μείνει αμετάβλητη για `delayMs`
export function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);

  return debounced;
}
