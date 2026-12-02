import { useRef, type RefObject } from 'react';

/** Build a mutable simulation once, and let resets discard its old state. */
export function useLazyRef<T extends object>(initialize: () => T): RefObject<T> {
  const ref = useRef<T | null>(null);
  if (ref.current === null) ref.current = initialize();
  return ref as RefObject<T>;
}
