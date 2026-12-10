import { useSyncExternalStore } from 'react';

const QUERY = '(prefers-reduced-motion: reduce)';
const mq = typeof window !== 'undefined' ? window.matchMedia(QUERY) : null;
const subscribe = (cb) => { mq?.addEventListener('change', cb); return () => mq?.removeEventListener('change', cb); };
export const prefersReducedMotion = () => !!mq?.matches;
export function useReducedMotion() {
  return useSyncExternalStore(subscribe, () => !!mq?.matches, () => false);
}
