import { type DependencyList, useCallback, useEffect, useRef, useState } from 'react';
import { describeError, type HumanError } from '../errors.js';

export type Loaded<T> =
  { status: 'loading' } | { status: 'ready'; data: T } | { status: 'failed'; error: HumanError };

/** Loads on mount and when `deps` change; `reload` loads again and keeps the shown data until the answer comes. */
export function useLoad<T>(
  loader: () => Promise<T>,
  deps: DependencyList,
): Loaded<T> & { reload: () => void } {
  const [state, setState] = useState<Loaded<T>>({ status: 'loading' });
  const [round, setRound] = useState(0);
  const latest = useRef(0);
  useEffect(() => {
    const ticket = (latest.current += 1);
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
