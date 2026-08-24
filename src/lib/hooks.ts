import { useCallback, useRef } from 'react';

/**
 * Stable wrapper around an async fetcher so handlers can be passed around
 * without re-creating closures each render.
 */
export function useServerlessFetch<T>(fn: (...args: any[]) => Promise<T>) {
  const fnRef = useRef(fn);
  fnRef.current = fn;
  const run = useCallback((...args: any[]) => fnRef.current(...args), []);
  return { run };
}
