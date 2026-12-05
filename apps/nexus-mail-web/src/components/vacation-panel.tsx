// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/vacation-panel.tsx
// Responsibility:   Implements vacation-panel.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import { decodeRules, encodeRules, isManagedVacation, splitVacationRules } from '@nexus-mail/domain';
import type { MailApi, VacationResponse } from '@nexus-mail/jmap-client';
import { useEffect, useState } from 'react';
import type { MessageKey } from '../i18n/messages';
import { panelFrame } from './panel-frame';
import { RULES_SCRIPT } from './rules-panel';

/** `datetime-local` value of a UTC date in the browser's time zone. */
export function toLocalInput(value: string | null): string {
  if (!value) return '';
  const date = new Date(value);
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

/** UTC date (JMAP `UTCDate`) of a `datetime-local` value, or null when empty. */
export function fromLocalInput(value: string): string | null {
  return value ? new Date(value).toISOString().replace(/\.\d{3}Z$/, 'Z') : null;
}

type Api = Pick<MailApi, 'vacation' | 'setVacation' | 'sieveScript' | 'saveSieveScript'>;

export interface VacationPanelProps {
  t: Record<MessageKey, string>;
  api: Api;
  /** Domain of the user's address: senders from it are "inside" for the separate reply. */
  ownDomain: string;
  onClose: () => void;
  embedded?: boolean;
}

/**
 * Automatic reply: one text for everyone (JMAP VacationResponse, RFC 8621 §8), or two — one for
 * senders of the own domain, one for the rest — kept as rules of the Sieve script. The server
 * answers each sender once per period.
 */
export function VacationPanel({ t, api, ownDomain, onClose, embedded }: VacationPanelProps) {
  const [value, setValue] = useState<VacationResponse | null>(null);
  const [split, setSplit] = useState(false);
  const [internal, setInternal] = useState('');
  const [external, setExternal] = useState('');
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    void Promise.all([api.vacation(), api.sieveScript(RULES_SCRIPT)]).then(([current, script]) => {
      const managed = decodeRules(script?.content).filter(isManagedVacation);
      const texts = managed.map((rule) => rule.actions.find((action) => action.type === 'vacation'));
      setSplit(managed.length === 2);
      const first = texts[0];
      const second = texts[1];
      setInternal(first?.type === 'vacation' ? first.text : '');
      setExternal(second?.type === 'vacation' ? second.text : '');
      setValue(
        current ?? {
          id: 'singleton',
          isEnabled: false,
          fromDate: null,
          toDate: null,
          subject: null,
          textBody: null,
          htmlBody: null,
        },
      );
    });
  }, [api]);

  if (!value) return null;
  const update = (patch: Partial<VacationResponse>) => {
    setValue({ ...value, ...patch });
    setStatus(null);
  };
  const input = 'w-full rounded-lg border border-line bg-canvas px-3 py-2';

  async function save(current: VacationResponse) {
    try {
      const script = await api.sieveScript(RULES_SCRIPT);
      const others = decodeRules(script?.content).filter((rule) => !isManagedVacation(rule));
      const managed =
        split && current.isEnabled
          ? splitVacationRules({
              subject: current.subject ?? '',
              internalText: internal,
              externalText: external,
              ownDomain,
              names: [t.vacationInternal, t.vacationExternal],
              ...(current.fromDate ? { activeFrom: current.fromDate.slice(0, 10) } : {}),
              ...(current.toDate ? { activeTo: current.toDate.slice(0, 10) } : {}),
            })
          : [];
      await api.saveSieveScript(RULES_SCRIPT, encodeRules([...managed, ...others]));
      await api.setVacation({
        isEnabled: current.isEnabled && !split,
        fromDate: current.fromDate,
        toDate: current.toDate,
        subject: current.subject,
        textBody: split ? null : current.textBody,
        htmlBody: split ? null : current.htmlBody,
      });
      setStatus(t.saved);
    } catch {
      setStatus(t.saveFailed);
    }
  }

  return (
    <section
      aria-labelledby="nm-vacation-title"
      {...panelFrame(
        embedded,
        'nm-enter fixed top-16 right-6 flex w-[min(480px,calc(100vw-2rem))] flex-col gap-3 rounded-2xl border border-line bg-raised p-5 shadow-xl',
      )}
    >
      <h2 id="nm-vacation-title" className="text-lg font-semibold">
        {t.vacation}
      </h2>
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          checked={value.isEnabled}
          onChange={(event) => {
            update({ isEnabled: event.target.checked });
          }}
        />
        <span>{t.vacationOn}</span>
      </label>
      <div className="flex gap-2">
        <label className="flex flex-1 flex-col gap-1">
          <span className="text-muted">{t.vacationFrom}</span>
          <input
            type="datetime-local"
            className={input}
            value={toLocalInput(value.fromDate)}
            onChange={(event) => {
              update({ fromDate: fromLocalInput(event.target.value) });
            }}
          />
        </label>
        <label className="flex flex-1 flex-col gap-1">
          <span className="text-muted">{t.vacationTo}</span>
          <input
            type="datetime-local"
            className={input}
            value={toLocalInput(value.toDate)}
            onChange={(event) => {
              update({ toDate: fromLocalInput(event.target.value) });
            }}
          />
        </label>
      </div>
      <label className="flex flex-col gap-1">
        <span className="text-muted">{t.subject}</span>
        <input
          className={input}
          value={value.subject ?? ''}
          onChange={(event) => {
            update({ subject: event.target.value || null });
          }}
        />
      </label>
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          checked={split}
          onChange={(event) => {
            setSplit(event.target.checked);
            setStatus(null);
          }}
        />
        <span>{t.vacationSplit}</span>
      </label>
      {split ? (
        <>
          <label className="flex flex-col gap-1">
            <span className="text-muted">{t.vacationInternalText}</span>
            <textarea
              className={`${input} min-h-24`}
              value={internal}
              onChange={(event) => {
                setInternal(event.target.value);
                setStatus(null);
              }}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-muted">{t.vacationExternalText}</span>
            <textarea
              className={`${input} min-h-24`}
              value={external}
              onChange={(event) => {
                setExternal(event.target.value);
                setStatus(null);
              }}
            />
          </label>
        </>
      ) : (
        <label className="flex flex-col gap-1">
          <span className="text-muted">{t.vacationText}</span>
          <textarea
            className={`${input} min-h-32`}
            value={value.textBody ?? ''}
            onChange={(event) => {
              update({ textBody: event.target.value || null });
            }}
          />
        </label>
      )}
      <p role="status" className="text-muted">
        {status}
      </p>
      <div className="flex gap-2">
        <button
          type="button"
          className="rounded-xl bg-accent px-5 py-2 font-semibold text-on-accent"
          onClick={() => {
            void save(value);
          }}
        >
          {t.save}
        </button>
        <button type="button" className="rounded-lg px-3 py-2 hover:bg-hover" onClick={onClose}>
          {t.close}
        </button>
      </div>
    </section>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
