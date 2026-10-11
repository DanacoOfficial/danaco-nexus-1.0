'use client';

import { useState } from 'react';
import { AdminError, type Mailbox } from '../client/admin-client';
import { LimitsForm } from './limits-form';
import { buttonClass, cardClass, dangerButtonClass, inputClass, type SavingPanelProps } from './panel';
import { ResourceView, useResource } from './resource';

const GB = 1024 ** 3;

const lines = (text: string) =>
  text
    .split(/[\s,;]+/)
    .map((entry) => entry.trim())
    .filter(Boolean);

/** One mailbox: usage, quota, sending on or off, legal hold, aliases, sending limits and deletion. */
function MailboxCard({
  mailbox,
  props,
  onChanged,
}: {
  mailbox: Mailbox;
  props: SavingPanelProps;
  onChanged: () => void;
}) {
  const { client, t, onError, onSaved } = props;
  const [quota, setQuota] = useState('');
  const [aliases, setAliases] = useState(mailbox.aliases.join(', '));
  const [deleting, setDeleting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const act = (action: Promise<unknown>) => {
    setNotice(null);
    action.then(() => {
      onSaved();
      onChanged();
    }, onError);
  };
  return (
    <li className={cardClass}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <strong className="break-all">{mailbox.address}</strong>
        <span className="text-muted">
          {(mailbox.usedBytes / GB).toFixed(2)} / {(mailbox.quotaBytes / GB).toFixed(1)} GB
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <form
          className="flex items-center gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            const gigabytes = Number(quota);
            if (Number.isFinite(gigabytes) && gigabytes > 0)
              act(client.setQuota(mailbox.id, Math.round(gigabytes * GB)));
          }}
        >
          <input
            aria-label={`${t.quota} ${mailbox.address}`}
            inputMode="decimal"
            className={`${inputClass} w-24`}
            value={quota}
            onChange={(event) => {
              setQuota(event.target.value);
            }}
          />
          <button type="submit" className={buttonClass}>
            {t.setQuota}
          </button>
        </form>
        <button
          type="button"
          className={buttonClass}
          onClick={() => {
            act(client.setSuspended(mailbox.id, !mailbox.suspended));
          }}
        >
          {mailbox.suspended ? t.resumeSending : t.suspendSending}
        </button>
        <button
          type="button"
          className={buttonClass}
          onClick={() => {
            act(client.setLegalHold(mailbox.id, !mailbox.legalHold));
          }}
        >
          {mailbox.legalHold ? t.releaseHold : t.legalHold}
        </button>
      </div>
      <form
        className="flex flex-wrap items-center gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          act(client.setAliases(mailbox.id, lines(aliases)));
        }}
      >
        <input
          aria-label={`${t.aliases} ${mailbox.address}`}
          className={`${inputClass} min-w-64 flex-1`}
          value={aliases}
          onChange={(event) => {
            setAliases(event.target.value);
          }}
        />
        <button type="submit" className={buttonClass}>
          {t.saveAliases}
        </button>
      </form>
      <LimitsForm
        t={t}
        label={`${t.limitsTitle} ${mailbox.address}`}
        inputs={[client, mailbox.id]}
        load={() => client.mailboxLimits(mailbox.id)}
        save={(limits) => client.setMailboxLimits(mailbox.id, limits)}
        onError={onError}
        onSaved={onSaved}
      />
      <div className="flex flex-wrap items-center gap-2">
        {deleting ? (
          <>
            <button
              type="button"
              className={dangerButtonClass}
              onClick={() => {
                setDeleting(false);
                setNotice(null);
                client.deleteMailbox(mailbox.id).then(
                  () => {
                    onSaved();
                    onChanged();
                  },
                  (error: unknown) => {
                    if (error instanceof AdminError && error.conflict) setNotice(t.mailboxHeld);
                    else onError(error);
                  },
                );
              }}
            >
              {t.confirmDelete}
            </button>
            <button
              type="button"
              className={buttonClass}
              onClick={() => {
                setDeleting(false);
              }}
            >
              {t.cancel}
            </button>
          </>
        ) : (
          <button
            type="button"
            className={dangerButtonClass}
            aria-label={`${t.deleteMailbox} ${mailbox.address}`}
            onClick={() => {
              setDeleting(true);
            }}
          >
            {t.deleteMailbox}
          </button>
        )}
        {notice ? <p role="alert">{notice}</p> : null}
      </div>
    </li>
  );
}

/** Mailboxes of one user in the organization's domains. */
export function MailboxesPanel(props: SavingPanelProps & { userId: string }) {
  const { client, organization, userId, t, onError } = props;
  const { state, reload } = useResource(
    () => client.mailboxes(organization, userId),
    [client, organization, userId],
    onError,
  );
  return (
    <ResourceView state={state} t={t} onRetry={reload}>
      {(mailboxes: Mailbox[]) =>
        mailboxes.length === 0 ? (
          <p className="text-muted">{t.mailboxesEmpty}</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {mailboxes.map((mailbox) => (
              <MailboxCard key={mailbox.id} mailbox={mailbox} props={props} onChanged={reload} />
            ))}
          </ul>
        )
      }
    </ResourceView>
  );
}
