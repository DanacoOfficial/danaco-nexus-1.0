import { Alert, Button, Spinner } from '@nexus/react';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ApiError } from './api/client';
import { useI18n } from './i18n';

/**
 * Message for any failure: known Problem Details codes are translated, others use the API text.
 * Failures outside the API (a canceled passkey prompt, for example) get the generic message.
 */
export function useProblemMessage() {
  const i18n = useI18n();
  return useCallback(
    (error: unknown) =>
      error instanceof ApiError
        ? i18n.problem(error.code, error.problem.detail ?? error.problem.title)
        : i18n.t('error.title'),
    [i18n],
  );
}

/** Runs a user action, exposing pending state and the translated error of the last attempt. */
export function useAction<A extends unknown[], R>(action: (...args: A) => Promise<R>) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<unknown>();
  const message = useProblemMessage();
  const latest = useRef(action);
  useEffect(() => {
    latest.current = action;
  });
  const run = useCallback(async (...args: A): Promise<R | undefined> => {
    setPending(true);
    setError(undefined);
    try {
      return await latest.current(...args);
    } catch (caught) {
      setError(caught);
      return undefined;
    } finally {
      setPending(false);
    }
  }, []);
  return {
    run,
    pending,
    error,
    message: error === undefined ? undefined : message(error),
    fieldError: (pointer: string) => (error instanceof ApiError ? error.field(pointer) : undefined),
    reset: () => setError(undefined),
  };
}

type Loaded<T> =
  { status: 'loading' } | { status: 'error'; error: unknown } | { status: 'ready'; data: T };

/** Loads data for a view; `reload` refetches after a change. */
export function useLoad<T>(load: () => Promise<T>, deps: readonly unknown[]) {
  const [state, setState] = useState<Loaded<T>>({ status: 'loading' });
  const [version, setVersion] = useState(0);
  const latest = useRef(load);
  useEffect(() => {
    latest.current = load;
  });
  useEffect(() => {
    let active = true;
    latest.current().then(
      (data) => active && setState({ status: 'ready', data }),
      (error: unknown) => active && setState({ status: 'error', error }),
    );
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version, ...deps]);
  // Ready data stays visible while it refreshes; a failed load shows the spinner again on retry.
  const reload = useCallback(() => {
    setState((previous) => (previous.status === 'error' ? { status: 'loading' } : previous));
    setVersion((v) => v + 1);
  }, []);
  return { state, reload };
}

/** Renders loading, error (with retry) and ready states of a `useLoad` result. */
export function Loadable<T>({
  state,
  reload,
  children,
}: {
  state: Loaded<T>;
  reload: () => void;
  children: (data: T) => ReactNode;
}) {
  const { t } = useI18n();
  const message = useProblemMessage();
  if (state.status === 'loading')
    return (
      <div className="flex justify-center py-12">
        <Spinner label={t('common.loading')} />
      </div>
    );
  if (state.status === 'error')
    return (
      <Alert tone="danger" heading={t('error.title')}>
        <p>{message(state.error)}</p>
        <Button variant="secondary" size="sm" onClick={reload}>
          {t('common.retry')}
        </Button>
      </Alert>
    );
  return <>{children(state.data)}</>;
}

export function ErrorMessage({ message }: { message: string | undefined }) {
  const { t } = useI18n();
  if (!message) return null;
  return (
    <Alert tone="danger" heading={t('error.title')}>
      {message}
    </Alert>
  );
}

export function PageTitle({ children }: { children: ReactNode }) {
  return (
    <h1 className="text-2xl font-semibold text-fg-default" tabIndex={-1}>
      {children}
    </h1>
  );
}

export function Section({
  title,
  children,
  actions,
}: {
  title: string;
  children: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <section className="nx-card flex flex-col gap-4" aria-label={title}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">{title}</h2>
        {actions}
      </div>
      {children}
    </section>
  );
}
