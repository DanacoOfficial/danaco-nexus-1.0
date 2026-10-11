import { type DependencyList, useCallback, useEffect, useRef, useState } from 'react';
import { describeError, type HumanError } from '@nexus-mail/client-core';

export type Loaded<T> =
  | { status: 'loading' }
  | { status: 'ready'; data: T }
  | { status: 'failed'; error: HumanError };

/** Runs a loader on mount and whenever `deps` change; `reload` runs it again (retry, refresh after a change). */
export function useLoad<T>(loader: () => Promise<T>, deps: DependencyList): Loaded<T> & { reload: () => void } {
  const [state, setState] = useState<Loaded<T>>({ status: 'loading' });
  const [round, setRound] = useState(0);
  const latest = useRef(0);
  useEffect(() => {
    const ticket = (latest.current += 1);
    // A load for a newer round or a changed key replaces this one; its answer is dropped.
    loader().then(
      (data) => {
        if (ticket === latest.current) setState({ status: 'ready', data });
      },
      (error: unknown) => {
        if (ticket === latest.current) setState({ status: 'failed', error: describeError(error) });
      },
    );
  }, [...deps, round]);
  const reload = useCallback(() => {
    setRound((value) => value + 1);
  }, []);
  return { ...state, reload };
}
