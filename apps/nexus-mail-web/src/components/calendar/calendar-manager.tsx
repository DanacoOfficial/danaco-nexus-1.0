// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/calendar/calendar-manager.tsx
// Responsibility:   Implements calendar-manager.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import {
  accessOf,
  type Calendar,
  type CalendarAccess,
  type DirectoryEntry,
  type PrincipalsApi,
} from '@nexus-mail/jmap-client';
import { CATEGORY_COLOR_NAMES } from '@nexus-mail/domain';
import { useEffect, useState } from 'react';
import type { MessageKey } from '../../i18n/messages';
import { Dialog } from '../dialog';
import { calendarColor } from './format';

const field = 'rounded-lg border border-line bg-canvas px-3 py-2';
const ACCESS: readonly CalendarAccess[] = ['free-busy', 'read', 'write'];

export interface CalendarManagerProps {
  t: Record<MessageKey, string>;
  /** Null creates a calendar. */
  calendar: Calendar | null;
  principals: Pick<PrincipalsApi, 'byEmail' | 'byIds'> | null;
  online: boolean;
  onCreate: (name: string, color: string) => Promise<void>;
  onUpdate: (id: string, patch: Record<string, unknown>) => Promise<void>;
  onRemove: (id: string) => Promise<void>;
  onShare: (id: string, principalId: string, access: CalendarAccess | null) => Promise<void>;
  onClose: () => void;
}

/** Name and colour of a calendar, the people it is shared with and what each may do, and its removal. */
export function CalendarManager(props: CalendarManagerProps) {
  const { t, calendar, principals } = props;
  const [name, setName] = useState(calendar?.name ?? '');
  const [color, setColor] = useState(calendar?.color ?? 'blue');
  const [people, setPeople] = useState<Record<string, DirectoryEntry>>({});
  const [address, setAddress] = useState('');
  const [access, setAccess] = useState<CalendarAccess>('read');
  const [problem, setProblem] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const shared = Object.entries(calendar?.shareWith ?? {});

  useEffect(() => {
    const ids = shared.map(([id]) => id);
    if (!principals || ids.length === 0) return;
    principals.byIds(ids).then(
      (entries) => {
        setPeople(Object.fromEntries(entries.map((entry) => [entry.id, entry])));
      },
      () => undefined,
    );
    // The names are read once per set of people, not at each render.
  }, [principals, shared.map(([id]) => id).join('|')]);

  async function run(action: () => Promise<void>, closes = false) {
    setBusy(true);
    setProblem(null);
    try {
      await action();
      if (closes) props.onClose();
    } catch {
      setProblem(t.saveFailed);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog title={calendar ? t.calendarEdit : t.calendarNew} closeLabel={t.close} onClose={props.onClose}>
      <form
        className="flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (!name.trim()) {
            setProblem(t.calendarNameMissing);
            return;
          }
          void run(
            () =>
              calendar
                ? props.onUpdate(calendar.id, { name: name.trim(), color })
                : props.onCreate(name.trim(), color),
            true,
          );
        }}
      >
        <label className="flex flex-col gap-1">
          <span className="text-muted">{t.calendarName}</span>
          <input
            data-autofocus
            className={field}
            value={name}
            onChange={(event) => {
              setName(event.target.value);
            }}
          />
        </label>
        <fieldset className="flex flex-wrap gap-2">
          <legend className="mb-1 text-muted">{t.calendarColor}</legend>
          {CATEGORY_COLOR_NAMES.map((entry) => (
            <label key={entry} className="cursor-pointer">
              <input
                type="radio"
                name="calendar-color"
                className="peer sr-only"
                checked={color === entry}
                onChange={() => {
                  setColor(entry);
                }}
              />
              <span
                className="block size-7 rounded-full border-2 border-transparent peer-checked:border-ink peer-focus-visible:outline peer-focus-visible:outline-2"
                style={{ background: calendarColor(entry) }}
                title={entry}
              />
              <span className="nm-sr-only">{entry}</span>
            </label>
          ))}
        </fieldset>
        <div className="flex justify-end gap-2">
          <button type="button" className="rounded-lg px-4 py-2 hover:bg-hover" onClick={props.onClose}>
            {t.cancel}
          </button>
          <button
            type="submit"
            disabled={busy || !props.online}
            className="rounded-xl bg-accent px-4 py-2 font-semibold text-on-accent"
          >
            {t.save}
          </button>
        </div>
      </form>
      {calendar && principals ? (
        <section aria-label={t.calendarSharing} className="flex flex-col gap-2 border-t border-line pt-3">
          <h3 className="font-semibold">{t.calendarSharing}</h3>
          <ul className="flex flex-col gap-1">
            {shared.map(([id, rights]) => (
              <li
                key={id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line px-3 py-1.5"
              >
                <span>{people[id]?.name ?? people[id]?.email ?? id}</span>
                <span className="flex items-center gap-2">
                  <select
                    aria-label={t.calendarAccess}
                    className={field}
                    value={accessOf(rights)}
                    onChange={(event) => {
                      void run(() => props.onShare(calendar.id, id, event.target.value as CalendarAccess));
                    }}
                  >
                    {ACCESS.map((entry) => (
                      <option key={entry} value={entry}>
                        {t[`calendarAccess_${entry}` as MessageKey]}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="rounded px-2 text-danger hover:bg-hover"
                    onClick={() => {
                      void run(() => props.onShare(calendar.id, id, null));
                    }}
                  >
                    {t.calendarUnshare}
                  </button>
                </span>
              </li>
            ))}
          </ul>
          <form
            className="flex flex-wrap items-end gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              void run(async () => {
                const person = await principals.byEmail(address.trim());
                if (!person) {
                  setProblem(t.delegateNotFound);
                  return;
                }
                await props.onShare(calendar.id, person.id, access);
                setAddress('');
              });
            }}
          >
            <label className="flex flex-col gap-1">
              <span className="text-muted">{t.delegateAddress}</span>
              <input
                type="email"
                required
                className={field}
                value={address}
                onChange={(event) => {
                  setAddress(event.target.value);
                }}
              />
            </label>
            <select
              aria-label={t.calendarAccess}
              className={field}
              value={access}
              onChange={(event) => {
                setAccess(event.target.value as CalendarAccess);
              }}
            >
              {ACCESS.map((entry) => (
                <option key={entry} value={entry}>
                  {t[`calendarAccess_${entry}` as MessageKey]}
                </option>
              ))}
            </select>
            <button
              type="submit"
              disabled={busy || !props.online}
              className="rounded-lg px-4 py-2 text-accent hover:bg-hover"
            >
              {t.calendarShare}
            </button>
          </form>
        </section>
      ) : null}
      {calendar ? (
        <div className="flex items-center justify-between gap-2 border-t border-line pt-3">
          {confirming ? (
            <>
              <span>{t.calendarDeleteConfirm.replace('{name}', calendar.name)}</span>
              <span className="flex gap-2">
                <button
                  type="button"
                  className="rounded-lg px-3 py-1.5 hover:bg-hover"
                  onClick={() => {
                    setConfirming(false);
                  }}
                >
                  {t.cancel}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  className="rounded-lg bg-danger px-3 py-1.5 text-white"
                  onClick={() => {
                    void run(() => props.onRemove(calendar.id), true);
                  }}
                >
                  {t.delete}
                </button>
              </span>
            </>
          ) : (
            <button
              type="button"
              disabled={calendar.isDefault === true}
              className="rounded-lg px-3 py-1.5 text-danger hover:bg-hover disabled:text-muted"
              onClick={() => {
                setConfirming(true);
              }}
            >
              {t.calendarDelete}
            </button>
          )}
        </div>
      ) : null}
      {problem ? (
        <p role="alert" className="text-danger">
          {problem}
        </p>
      ) : null}
    </Dialog>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
