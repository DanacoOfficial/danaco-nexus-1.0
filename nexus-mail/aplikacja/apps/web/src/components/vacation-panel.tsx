'use client';

import type { MailApi, VacationResponse } from '@nexus-mail/jmap-client';
import { useEffect, useState } from 'react';
import type { MessageKey } from '../i18n/messages';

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

/**
 * Automatic reply (JMAP VacationResponse, RFC 8621 §8): on/off, optional period, subject and text.
 * The mail server answers each sender once per period, so nobody gets a reply to every message.
 */
export function VacationPanel({
  t,
  api,
  onClose,
}: {
  t: Record<MessageKey, string>;
  api: Pick<MailApi, 'vacation' | 'setVacation'>;
  onClose: () => void;
}) {
  const [value, setValue] = useState<VacationResponse | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    void api.vacation().then((current) => {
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

  return (
    <section
      role="dialog"
      aria-labelledby="nm-vacation-title"
      className="nm-enter fixed top-16 right-6 flex w-[min(480px,calc(100vw-2rem))] flex-col gap-3 rounded-2xl border border-line bg-raised p-5 shadow-xl"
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
      <p role="status" className="text-muted">
        {status}
      </p>
      <div className="flex gap-2">
        <button
          type="button"
          className="rounded-xl bg-accent px-5 py-2 font-semibold text-on-accent"
          onClick={() => {
            void api
              .setVacation({
                isEnabled: value.isEnabled,
                fromDate: value.fromDate,
                toDate: value.toDate,
                subject: value.subject,
                textBody: value.textBody,
                htmlBody: value.htmlBody,
              })
              .then(() => {
                setStatus(t.saved);
              })
              .catch(() => {
                setStatus(t.saveFailed);
              });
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
