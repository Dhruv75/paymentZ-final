import { useEffect, useState } from "react";

/** Debounce a fast-changing value (e.g. search input) to avoid an API call per keystroke. */
export default function useDebounce(value, delayMs = 300) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(t);
  }, [value, delayMs]);
  return debounced;
}
