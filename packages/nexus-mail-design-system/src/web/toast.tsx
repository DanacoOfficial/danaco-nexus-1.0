// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/web/toast.tsx
// Responsibility:   Implements toast.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { cx } from './internal.js';

export type ToastTone = 'info' | 'success' | 'warning' | 'danger';

export interface ToastOptions {
  title: string;
  description?: string;
  tone?: ToastTone;
  /** One follow-up action, typically undo. */
  action?: { label: string; onAction: () => void };
  /** Milliseconds before the toast closes itself; null keeps it until dismissed. */
  durationMs?: number | null;
}

interface ToastEntry extends ToastOptions {
  id: number;
}

export interface ToastApi {
  show: (options: ToastOptions) => number;
  dismiss: (id: number) => void;
}

const ToastContext = createContext<ToastApi | null>(null);

export function useToast(): ToastApi {
  const api = useContext(ToastContext);
  if (!api) throw new Error('useToast must be used inside <ToastProvider>');
  return api;
}

/** How long a toast stays: actions and errors need more time to read and use. */
export function defaultToastDuration(options: ToastOptions): number {
  if (options.action) return 10_000;
  return options.tone === 'danger' ? 10_000 : 6_000;
}

interface ToastItemProps {
  entry: ToastEntry;
  dismissLabel: string;
  onDismiss: (id: number) => void;
}

function ToastItem({ entry, dismissLabel, onDismiss }: ToastItemProps) {
  const [paused, setPaused] = useState(false);
  const tone = entry.tone ?? 'info';
  const duration = entry.durationMs === undefined ? defaultToastDuration(entry) : entry.durationMs;

  useEffect(() => {
    if (duration === null || paused) return undefined;
    const timer = window.setTimeout(() => {
      onDismiss(entry.id);
    }, duration);
    return () => {
      window.clearTimeout(timer);
    };
  }, [duration, paused, entry.id, onDismiss]);

  return (
    <div
      className={cx('nm-toast', `nm-toast-${tone}`)}
      role={tone === 'danger' ? 'alert' : 'status'}
      onMouseEnter={() => {
        setPaused(true);
      }}
      onMouseLeave={() => {
        setPaused(false);
      }}
      onFocus={() => {
        setPaused(true);
      }}
      onBlur={() => {
        setPaused(false);
      }}
    >
      <div className="nm-toast-text">
        <p className="nm-toast-title">{entry.title}</p>
        {entry.description ? <p className="nm-toast-description">{entry.description}</p> : null}
      </div>
      {entry.action ? (
        <button
          type="button"
          className="nm-toast-action"
          onClick={() => {
            entry.action?.onAction();
            onDismiss(entry.id);
          }}
        >
          {entry.action.label}
        </button>
      ) : null}
      <button
        type="button"
        className="nm-toast-dismiss"
        aria-label={dismissLabel}
        onClick={() => {
          onDismiss(entry.id);
        }}
      >
        <span aria-hidden="true">×</span>
      </button>
    </div>
  );
}

export interface ToastProviderProps {
  children: ReactNode;
  /** Accessible name of the notification area. */
  regionLabel: string;
  /** Accessible name of each close button. */
  dismissLabel: string;
  /** Oldest toasts are dropped beyond this many. */
  limit?: number;
}

/** Hosts the toast area and provides `useToast()` to the tree below. */
export function ToastProvider({ children, regionLabel, dismissLabel, limit = 4 }: ToastProviderProps) {
  const [entries, setEntries] = useState<readonly ToastEntry[]>([]);
  const counter = useRef(0);

  const dismiss = useCallback((id: number) => {
    setEntries((current) => current.filter((entry) => entry.id !== id));
  }, []);

  const show = useCallback(
    (options: ToastOptions) => {
      counter.current += 1;
      const id = counter.current;
      setEntries((current) => [...current, { ...options, id }].slice(-limit));
      return id;
    },
    [limit],
  );

  const api = useMemo(() => ({ show, dismiss }), [show, dismiss]);

  return (
    <ToastContext value={api}>
      {children}
      <div className="nm-toast-region" role="region" aria-label={regionLabel}>
        {entries.map((entry) => (
          <ToastItem key={entry.id} entry={entry} dismissLabel={dismissLabel} onDismiss={dismiss} />
        ))}
      </div>
    </ToastContext>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
