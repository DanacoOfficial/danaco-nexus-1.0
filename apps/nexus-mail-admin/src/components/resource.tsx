// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-admin/src/components/resource.tsx
// Responsibility:   Implements resource.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import { Button } from '@nexus-mail/design-system/web';
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { AdminError } from '../client/admin-client';
import type { Texts } from './panel';

export type ResourceState<T> =
  { status: 'loading' } | { status: 'failed'; forbidden: boolean } | { status: 'ready'; data: T };

/**
 * Loads data when `inputs` change and again on `reload`. A failure is reported through `onError` and
 * leaves the section in the `failed` state, which {@link ResourceView} shows with a retry button.
 * With `quietForbidden` a refusal by the role is only shown in the section, not as a notice.
 */
export function useResource<T>(
  load: () => Promise<T>,
  inputs: readonly unknown[],
  onError: (error: unknown) => void,
  quietForbidden = false,
) {
  const [state, setState] = useState<ResourceState<T>>({ status: 'loading' });
  const [version, setVersion] = useState(0);
  const report = useRef(onError);
  report.current = onError;
  const loader = useRef(load);
  loader.current = load;
  const lastInputs = useRef<readonly unknown[] | null>(null);
  useEffect(() => {
    let current = true;
    // A reload after a save keeps showing the data it replaces: the section does not blink away, and a
    // confirmation window or the focus inside it survives. Other inputs (another organization) start empty.
    const sameInputs =
      lastInputs.current !== null &&
      lastInputs.current.length === inputs.length &&
      lastInputs.current.every((value, index) => Object.is(value, inputs[index]));
    lastInputs.current = inputs;
    setState((now) => (sameInputs && now.status === 'ready' ? now : { status: 'loading' }));
    loader.current().then(
      (data) => {
        if (current) setState({ status: 'ready', data });
      },
      (error: unknown) => {
        if (!current) return;
        const forbidden = error instanceof AdminError && error.forbidden;
        setState({ status: 'failed', forbidden });
        if (!(quietForbidden && forbidden)) report.current(error);
      },
    );
    return () => {
      current = false;
    };
  }, [...inputs, version]);
  const reload = useCallback(() => {
    setVersion((value) => value + 1);
  }, []);
  const replace = useCallback((data: T) => {
    setState({ status: 'ready', data });
  }, []);
  return { state, reload, replace };
}

/** The loading and failed states of a section; `children` renders the loaded data. */
export function ResourceView<T>({
  state,
  t,
  onRetry,
  forbiddenText,
  children,
}: {
  state: ResourceState<T>;
  t: Texts;
  onRetry: () => void;
  forbiddenText?: string;
  children: (data: T) => ReactNode;
}) {
  if (state.status === 'loading')
    return (
      <p role="status" className="text-muted">
        {t.loading}
      </p>
    );
  if (state.status === 'failed')
    return state.forbidden && forbiddenText ? (
      <p role="status" className="text-muted">
        {forbiddenText}
      </p>
    ) : (
      <p>
        <Button onClick={onRetry}>{t.retry}</Button>
      </p>
    );
  return <>{children(state.data)}</>;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
