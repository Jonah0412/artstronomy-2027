import { useSyncExternalStore } from 'react';

// Subscribe to any CSS media query. Used for the responsive tiers (§9).
export function useMedia(query) {
  const subscribe = (cb) => {
    const mq = window.matchMedia(query);
    mq.addEventListener('change', cb);
    return () => mq.removeEventListener('change', cb);
  };
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches, () => false);
}

export const useIsDesktop = () => useMedia('(min-width: 1200px)');
export const useIsMobile = () => useMedia('(max-width: 767px)');
export const useIsTablet = () => useMedia('(min-width: 768px) and (max-width: 1199px)');
export const useFinePointer = () => useMedia('(pointer: fine)');

// 1u in px for the current tier (mirrors the --u custom property in tokens.css).
export function unitPx() {
  const w = window.innerWidth;
  return w / (w >= 1200 ? 1440 : w >= 768 ? 834 : 390);
}

// css helper for inline styles: u(24) -> "calc(24 * var(--u))"
export const u = (n) => `calc(${n} * var(--u))`;
