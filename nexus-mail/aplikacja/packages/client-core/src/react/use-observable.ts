import { useSyncExternalStore } from 'react';
import type { Observable } from '../collab/observable.js';

/** The current state of a controller of the offline copies; the component renders again when it changes. */
export function useObservable<S extends object>(source: Observable<S>): S {
  return useSyncExternalStore(source.subscribe, source.snapshot, source.snapshot);
}
