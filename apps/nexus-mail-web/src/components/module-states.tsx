// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/module-states.tsx
// Responsibility:   Implements module-states.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import type { ReactNode } from 'react';
import type { MessageKey } from '../i18n/messages';

type Texts = Record<MessageKey, string>;

/** Grey placeholders in the shape of the content while a module loads. */
export function ModuleSkeleton({ t, rows = 6, label }: { t: Texts; rows?: number; label?: string }) {
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-3 p-5">
      {Array.from({ length: rows }, (_, index) => (
        <div
          key={index}
          className="h-10 rounded-lg bg-subtle motion-safe:animate-pulse"
          style={{ width: `${String(96 - ((index * 13) % 40))}%` }}
        />
      ))}
      <span className="nm-sr-only">{label ?? t.loading}</span>
    </div>
  );
}

/** Shown above a module while the connection is down or changes wait to be sent. */
export function OfflineNotice({ t, pending, online }: { t: Texts; pending: number; online: boolean }) {
  if (online && pending === 0) return null;
  return (
    <p role="status" className="mx-5 mt-3 rounded-lg bg-subtle px-3 py-2 text-muted">
      {online ? t.moduleSyncing : t.moduleOffline}
      {pending > 0 ? ` ${t.modulePending.replace('{count}', String(pending))}` : ''}
    </p>
  );
}

export function ModuleError({ t, onRetry }: { t: Texts; onRetry: () => void }) {
  return (
    <div
      role="alert"
      className="m-5 flex flex-wrap items-center gap-3 rounded-lg border border-line px-4 py-3"
    >
      <span className="text-danger">{t.moduleLoadFailed}</span>
      <button type="button" className="rounded-lg px-3 py-1 text-accent hover:bg-hover" onClick={onRetry}>
        {t.retry}
      </button>
    </div>
  );
}

export function EmptyState({ title, hint, action }: { title: string; hint?: string; action?: ReactNode }) {
  return (
    <div className="grid place-items-center gap-2 p-10 text-center">
      <p className="text-lg font-semibold">{title}</p>
      {hint ? <p className="max-w-md text-muted">{hint}</p> : null}
      {action}
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
