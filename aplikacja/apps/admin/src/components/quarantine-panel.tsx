'use client';

import type { QuarantineListing } from '../client/admin-client';
import { count } from '../i18n/messages';
import { ConfirmButton } from './confirm-button';
import { buttonClass, type SavingPanelProps } from './panel';
import { ResourceView, useResource } from './resource';

/** Quarantined (Junk) messages: headers only; the content is never shown (ADR-0029). */
export function QuarantinePanel({ client, organization, t, onError, onSaved }: SavingPanelProps) {
  const { state, reload } = useResource(
    () => client.quarantine(organization),
    [client, organization],
    onError,
  );
  const act = (action: Promise<void>) => {
    action.then(() => {
      onSaved();
      reload();
    }, onError);
  };
  return (
    <ResourceView state={state} t={t} onRetry={reload}>
      {(listing: QuarantineListing) => (
        <div className="flex flex-col gap-3">
          {listing.failed > 0 ? <p>{count(t, 'quarantinePartial', listing.failed)}</p> : null}
          {listing.messages.length === 0 ? <p className="text-muted">{t.empty}</p> : null}
          {listing.messages.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left [&_td]:py-1.5 [&_td]:pr-4 [&_th]:pr-4">
                <thead>
                  <tr>
                    <th>{t.when}</th>
                    <th>{t.quarantineMailbox}</th>
                    <th>{t.sender}</th>
                    <th>{t.quarantineSubject}</th>
                    <th>{t.quarantineScore}</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {listing.messages.map((message) => (
                    <tr key={`${message.mailboxId}/${message.id}`}>
                      <td>{message.receivedAt.replace('T', ' ').slice(0, 19)}</td>
                      <td>{message.mailbox}</td>
                      <td>{message.from || '—'}</td>
                      <td>{message.subject || '—'}</td>
                      <td>{message.spamScore === null ? '—' : String(message.spamScore)}</td>
                      <td className="flex gap-2">
                        <button
                          type="button"
                          className={buttonClass}
                          onClick={() => {
                            act(client.releaseQuarantined(organization, message.mailboxId, message.id));
                          }}
                        >
                          {t.quarantineRelease}
                        </button>
                        <ConfirmButton
                          t={t}
                          label={t.quarantineDelete}
                          title={t.confirmQuarantineTitle}
                          confirmLabel={t.confirmQuarantineAction}
                          target={message.subject || message.from || message.id}
                          onConfirm={() => {
                            act(client.deleteQuarantined(organization, message.mailboxId, message.id));
                          }}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </div>
      )}
    </ResourceView>
  );
}
