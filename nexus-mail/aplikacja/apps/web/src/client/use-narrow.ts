import { useSyncExternalStore } from 'react';

const QUERY = '(max-width: 1023px)';

/** True on screens narrower than the width at which the three mail columns fit side by side. */
export function useNarrow(): boolean {
  return useSyncExternalStore(
    (listener) => {
      const query = window.matchMedia(QUERY);
      query.addEventListener('change', listener);
      return () => {
        query.removeEventListener('change', listener);
      };
    },
    () => window.matchMedia(QUERY).matches,
    () => false,
  );
}
