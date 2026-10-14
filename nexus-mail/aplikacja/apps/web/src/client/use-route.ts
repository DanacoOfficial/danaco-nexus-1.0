import { useCallback, useSyncExternalStore } from 'react';
import { DEFAULT_ROUTE, formatRoute, parseRoute, type Route, sameRoute } from './route';

function subscribe(listener: () => void): () => void {
  window.addEventListener('hashchange', listener);
  return () => {
    window.removeEventListener('hashchange', listener);
  };
}

/** The address hash is the route, so the browser's back button and links to a screen work as they should. */
export function useRoute(): [Route, (route: Route, replace?: boolean) => void] {
  const hash = useSyncExternalStore(
    subscribe,
    () => window.location.hash,
    () => '',
  );
  const navigate = useCallback((route: Route, replace = false) => {
    if (sameRoute(route, parseRoute(window.location.hash))) return;
    if (replace) {
      window.history.replaceState(null, '', formatRoute(route));
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    } else window.location.hash = formatRoute(route);
  }, []);
  return [hash ? parseRoute(hash) : DEFAULT_ROUTE, navigate];
}
