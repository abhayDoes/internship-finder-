import { useEffect, useState } from 'react';

/**
 * Delays updating a rapidly changing value (e.g. search input)
 * to avoid spamming API requests on every keystroke.
 */
export function useDebounce(value, delayMs = 350) {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);

  return debounced;
}
