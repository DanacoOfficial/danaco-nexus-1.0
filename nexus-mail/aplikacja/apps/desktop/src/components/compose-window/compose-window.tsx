import { useEffect, useReducer, useRef, useState } from 'react';
import { getCurrentWebviewWindow } from '@tauri-apps/api/webviewWindow';
import {
  Button,
  type Contact,
  ContactPicker,
  Dialog,
  Editor,
  EditorRow,
  Input,
  Select,
  Textarea,
} from '@nexus-mail/design-system/web';

import { formatAddress, parseAddressList } from '@nexus-mail/domain';
import {
  type ClientTranslator,
  Composer,
  type ComposeSeed,
  seedToFields,
  ComposeSession,
  describeError,
  type MailAccount,
  mailboxWithRole,
  uiLabels,
} from '@nexus-mail/client-core';
import type { Identity } from '@nexus-mail/jmap-client';

import { loadIdentities } from '../../data/account-data.js';
import { openReplica, type Replica } from '../../data/replica.js';
import { tauriShell } from '../../shell.js';
import './compose-window.css';

export interface ComposeWindowProps {
  account: MailAccount;
  translator: ClientTranslator;
  seed: ComposeSeed;
}

interface Prepared {
  session: ComposeSession;
  identities: readonly Identity[];
  replica: Replica;
}

async function prepare(
  account: MailAccount,
  translator: ClientTranslator,
  seed: ComposeSeed,
): Promise<Prepared> {
  // Everything is read from the copy on this computer first, so a message can be written without the server.
  const replica = await openReplica(account, localStorage, { mailOnly: true });
  const [identities, mailboxes, core] = await Promise.all([
    loadIdentities(account, localStorage),
    replica.repository.mailboxes(),
    account.client.connect().catch(() => null),
  ]);
  const identity = identities[0];
  const drafts = mailboxWithRole(mailboxes, 'drafts');
  const sent = mailboxWithRole(mailboxes, 'sent');
  if (!identity) throw new Error('no-identity');
  if (!drafts || !sent) throw new Error('no-mailbox');
  const { fields, draftId } = await seedToFields(seed, {
    identity,
    translator,
    loadEmail: async (id) => {
      const email = await replica.repository.message(id);
      return { accountId: account.mail.accountId, state: '', list: email ? [email] : [], notFound: email ? [] : [id] };
    },
  });
  const composer = new Composer(account.mail, { drafts: drafts.id, sent: sent.id });
  if (draftId) composer.adopt(draftId);
  const queued = crypto.randomUUID();
  const session = new ComposeSession(
    {
      composer,
      identities: identities,
      queue: {
        keep: (message) =>
          replica.outbox.keep(queued, {
            kind: message.kind,
            fields: message.fields,
            identityId: message.fields.identityId,
            ...(message.sendAt ? { sendAt: message.sendAt } : {}),
          }),
        drop: () => replica.outbox.drop(queued),
      },
      upload: async (bytes, name, type) => {
        const uploaded = await account.client.upload(account.mail.accountId, bytes, type);
        return { blobId: uploaded.blobId, type: uploaded.type, name, size: uploaded.size };
      },
      pickFiles: () => tauriShell.pickFiles(),
      readFile: (path) => tauriShell.readFile(path),
      maxUploadBytes: core?.capabilities['urn:ietf:params:jmap:core'].maxSizeUpload ?? 25 * 1024 * 1024,
    },
    fields,
  );
  return { session, identities, replica };
}

/** The message window: loads what it was asked to open, then shows the form. */
export function ComposeWindow({ account, translator, seed }: ComposeWindowProps) {
  const [prepared, setPrepared] = useState<Prepared | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  useEffect(() => {
    prepare(account, translator, seed).then(setPrepared, (error: unknown) => {
      const human = describeError(error);
      setFailure(translator.t(human.key, human.params));
    });
  }, [account, translator, seed]);
  useEffect(
    () => () => {
      prepared?.session.dispose();
      prepared?.replica.store.close();
    },
    [prepared],
  );
  if (failure) {
    return (
      <main className="compose-window-state" role="alert">
        <p>{failure}</p>
        <Button onClick={() => void getCurrentWebviewWindow().close()}>
          {translator.t('actions.close')}
        </Button>
      </main>
    );
  }
  if (!prepared)
    return (
      <main className="compose-window-state" role="status">
        {translator.t('states.loading')}
      </main>
    );
  return <ComposeForm account={account} translator={translator} {...prepared} />;
}

const toContacts = (text: string): Contact[] =>
  parseAddressList(text).valid.map((address) => ({
    id: address.email,
    name: address.name,
    email: address.email,
  }));
const fromContacts = (contacts: readonly Contact[]) =>
  contacts.map((contact) => formatAddress({ name: contact.name, email: contact.email })).join(', ');

function ComposeForm({
  account,
  translator,
  session,
  identities,
}: Pick<ComposeWindowProps, 'account' | 'translator'> & Prepared) {
  const t = translator.t;
  const [, redraw] = useReducer((value: number) => value + 1, 0);
  const [queries, setQueries] = useState({ to: '', cc: '', bcc: '' });
  const [suggestions, setSuggestions] = useState<Contact[]>([]);
  const [showCopies, setShowCopies] = useState(session.fields.cc !== '' || session.fields.bcc !== '');
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [later, setLater] = useState('');
  const [laterProblem, setLaterProblem] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const sentTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const labels = uiLabels(translator).contacts;
  const { fields, status, error } = session;

  useEffect(() => session.subscribe(redraw), [session]);

  useEffect(() => {
    const active = (['to', 'cc', 'bcc'] as const).find((name) => queries[name].length > 1);
    if (!active) {
      setSuggestions([]);
      return;
    }
    const timer = setTimeout(() => {
      void account
        .contacts()
        .then((api) => api.search(queries[active], 8))
        .then((cards) => {
          setSuggestions(
            cards.flatMap((card) => {
              const email = Object.values(card.emails ?? {})[0]?.address;
              return email ? [{ id: card.id, name: card.name?.full ?? null, email }] : [];
            }),
          );
        })
        .catch(() => {
          setSuggestions([]);
        });
    }, 200);
    return () => {
      clearTimeout(timer);
    };
  }, [queries, account]);

  const close = () => void getCurrentWebviewWindow().close();

  useEffect(() => {
    if (status !== 'sent' || !session.undo) return;
    const releaseAt = session.undo.releaseAt.getTime();
    const tick = () => {
      const left = Math.max(0, Math.ceil((releaseAt - Date.now()) / 1000));
      setSecondsLeft(left);
      if (left === 0) {
        if (sentTimer.current) clearInterval(sentTimer.current);
        close();
      }
    };
    tick();
    sentTimer.current = setInterval(tick, 500);
    return () => {
      if (sentTimer.current) clearInterval(sentTimer.current);
    };
  }, [status, session]);

  const picker = (name: 'to' | 'cc' | 'bcc', label: string) => (
    <EditorRow label={label} htmlFor={`compose-${name}`}>
      <ContactPicker
        id={`compose-${name}`}
        selected={toContacts(fields[name])}
        suggestions={queries[name].length > 1 ? suggestions : []}
        query={queries[name]}
        labels={{ ...labels, field: label }}
        allowFreeform
        onQueryChange={(query) => {
          setQueries((current) => ({ ...current, [name]: query }));
        }}
        onChange={(selected) => {
          session.update({ [name]: fromContacts(selected) });
        }}
      />
    </EditorRow>
  );

  const statusText =
    status === 'saving'
      ? t('compose.saving')
      : status === 'saved'
        ? t('states.saved')
        : status === 'sending'
          ? t('states.sending')
          : error
            ? t(error.key, error.params)
            : '';

  if (status === 'queued') {
    return (
      <main className="compose-window-state" role="status">
        <p>{t('offline.queued')}</p>
        <div className="compose-window-actions">
          <Button variant="primary" onClick={close}>
            {t('actions.close')}
          </Button>
        </div>
      </main>
    );
  }

  if (status === 'sent' && session.undo) {
    return (
      <main className="compose-window-state" role="status">
        <p>
          {t('mail.undoSend')} ({t('compose.hold', { seconds: secondsLeft })})
        </p>
        <div className="compose-window-actions">
          <Button variant="primary" onClick={() => void session.undoSend()}>
            {t('actions.undo')}
          </Button>
          <Button onClick={close}>{t('actions.close')}</Button>
        </div>
      </main>
    );
  }

  return (
    <div className="compose-window">
      <Editor
        label={t('mail.newMessage')}
        status={statusText}
        onSubmit={() => void session.send()}
        fields={
          <>
            <Select
              label={t('compose.from')}
              value={fields.identityId}
              options={identities.map((identity) => ({
                value: identity.id,
                label: `${identity.name} <${identity.email}>`,
              }))}
              onChange={(event) => {
                session.update({ identityId: event.target.value });
              }}
            />
            {picker('to', t('mail.to'))}
            {showCopies ? (
              <>
                {picker('cc', t('mail.cc'))}
                {picker('bcc', t('mail.bcc'))}
              </>
            ) : (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setShowCopies(true);
                }}
              >
                {t('compose.showCopies')}
              </Button>
            )}
            <Input
              label={t('mail.subject')}
              value={fields.subject}
              onChange={(event) => {
                session.update({ subject: event.target.value });
              }}
            />
          </>
        }
        footer={
          <>
            <Button variant="primary" loading={status === 'sending'} onClick={() => void session.send()}>
              {t('actions.send')}
            </Button>
            <Input
              label={t('compose.sendAt')}
              type="datetime-local"
              value={later}
              onChange={(event) => {
                setLater(event.target.value);
                setLaterProblem(false);
              }}
            />
            <Button
              disabled={later === ''}
              onClick={() => {
                const at = new Date(later);
                if (Number.isNaN(at.getTime()) || at.getTime() <= Date.now()) {
                  setLaterProblem(true);
                  return;
                }
                void session.send(at);
              }}
            >
              {t('compose.sendLater')}
            </Button>
            {laterProblem ? <span role="alert">{t('compose.sendAtPast')}</span> : null}
            <Button onClick={() => void session.attach()}>{t('compose.attach')}</Button>
            <Button onClick={() => void session.saveNow()}>{t('actions.saveDraft')}</Button>
            <Button
              variant="ghost"
              onClick={() => {
                setConfirmDiscard(true);
              }}
            >
              {t('actions.discard')}
            </Button>
          </>
        }
      >
        <Textarea
          label={t('compose.message')}
          className="compose-window-body"
          value={fields.text}
          onChange={(event) => {
            session.update({ text: event.target.value });
          }}
          rows={14}
        />
        {fields.attachments.length > 0 ? (
          <ul className="compose-window-attachments" aria-label={t('mail.attachments')}>
            {fields.attachments.map((attachment) => (
              <li key={attachment.blobId} className="compose-window-attachment">
                <span>
                  {attachment.name} ({translator.formatBytes(attachment.size)})
                </span>
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label={t('compose.removeAttachment', { name: attachment.name })}
                  onClick={() => {
                    session.removeAttachment(attachment.blobId);
                  }}
                >
                  {t('actions.delete')}
                </Button>
              </li>
            ))}
          </ul>
        ) : null}
      </Editor>
      <Dialog
        open={confirmDiscard}
        onClose={() => {
          setConfirmDiscard(false);
        }}
        title={t('compose.discardTitle')}
        description={t('compose.discardBody')}
        closeLabel={t('actions.close')}
        footer={
          <>
            <Button
              onClick={() => {
                setConfirmDiscard(false);
              }}
            >
              {t('compose.keepEditing')}
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                void session.discard().then(close);
              }}
            >
              {t('actions.discard')}
            </Button>
          </>
        }
      >
        {null}
      </Dialog>
    </div>
  );
}
