// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/components/compose-window/compose-window.tsx
// Responsibility:   Implements compose-window.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useEffect, useReducer, useRef, useState, useSyncExternalStore } from 'react';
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

import {
  applyTemplateHtml,
  applyTemplateText,
  type DomWindow,
  extractInlineImages,
  formatAddress,
  htmlToText,
  parseAddressList,
  sanitizeOutgoingHtml,
  SIGNATURE_CLASS,
  textToHtml,
  wrapOutgoingHtml,
} from '@nexus-mail/domain';
import {
  browserLedger,
  type ClientTranslator,
  type AssistantMail,
  type ComposeFields,
  Composer,
  type ComposeSeed,
  LocalBlobs,
  sessionProtector,
  seedToFields,
  ComposeSession,
  describeError,
  type MailAccount,
  mailboxWithRole,
  mimeFromName,
  toAssistantMail,
  UploadQueue,
  uiLabels,
} from '@nexus-mail/client-core';
import {
  DEFAULT_SETTINGS,
  type DraftInlineImage,
  type Identity,
  type Importance,
  type MailTemplate,
  TemplatesApi,
} from '@nexus-mail/jmap-client';
import { type Editor as RichEditorInstance, EditorContent } from '@tiptap/react';

import { cryptoService } from '../../crypto.js';
import { PassphraseDialog } from '../passphrase-dialog/passphrase-dialog.js';
import { ComposeProtection } from './compose-protection.js';
import { ComposeAssistant } from '../compose-assistant/compose-assistant.js';
import { RichToolbar, setSignature, useRichEditor } from '../rich-editor/rich-editor.js';

import { loadIdentities, loadUserSettings } from '../../data/account-data.js';
import { openReplica, type Replica } from '../../data/replica.js';
import { tauriShell } from '../../shell.js';
import './compose-window.css';

export interface ComposeWindowProps {
  account: MailAccount;
  translator: ClientTranslator;
  seed: ComposeSeed;
}

/** What the open form supplies to the session when the message is stored or sent (the editor lives in the form). */
interface FormHooks {
  build: (fields: ComposeFields) => Promise<Partial<ComposeFields>>;
}

interface Prepared {
  session: ComposeSession;
  identities: readonly Identity[];
  replica: Replica;
  hooks: FormHooks;
  uploads: UploadQueue;
  /** Files of a message to be encrypted, kept on this computer instead of the server (ADR-0096). */
  local: LocalBlobs;
  templates: readonly MailTemplate[];
  /** The draft continued in this window; its signature is already part of the text. */
  draftId: string | null;
  /** The conversation this message answers (oldest first), for the help of the assistant; empty for a new message. */
  thread: AssistantMail[];
}

async function prepare(
  account: MailAccount,
  translator: ClientTranslator,
  seed: ComposeSeed,
): Promise<Prepared> {
  // Everything is read from the copy on this computer first, so a message can be written without the server.
  const replica = await openReplica(account, localStorage, { mailOnly: true });
  const [identities, mailboxes, core, templates] = await Promise.all([
    loadIdentities(account, localStorage),
    replica.repository.mailboxes(),
    account.client.connect().catch(() => null),
    TemplatesApi.open(account.client)
      .then((api) => api.list())
      .catch(() => [] as MailTemplate[]),
  ]);
  // The person's choices kept in the account: the sender used first and the time to take a sent message back.
  const preferences = await loadUserSettings(account, localStorage).catch(() => DEFAULT_SETTINGS);
  const identity = identities.find((entry) => entry.id === preferences.defaultIdentityId) ?? identities[0];
  const drafts = mailboxWithRole(mailboxes, 'drafts');
  const sent = mailboxWithRole(mailboxes, 'sent');
  if (!identity) throw new Error('no-identity');
  if (!drafts || !sent) throw new Error('no-mailbox');
  const { fields, draftId } = await seedToFields(seed, {
    identity,
    translator,
    loadEmail: async (id) => {
      const email = await replica.repository.message(id);
      return {
        accountId: account.mail.accountId,
        state: '',
        list: email ? [email] : [],
        notFound: email ? [] : [id],
      };
    },
  });
  const composer = new Composer(
    account.mail,
    { drafts: drafts.id, sent: sent.id },
    { undoSeconds: preferences.undoSeconds },
  );
  if (draftId) composer.adopt(draftId);
  const queued = crypto.randomUUID();
  const hooks: FormHooks = { build: () => Promise.resolve({}) };
  const maxUploadBytes = core?.capabilities['urn:ietf:params:jmap:core'].maxSizeUpload ?? 25 * 1024 * 1024;
  const local = new LocalBlobs();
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
            ...(message.sealed ? { sealed: message.sealed } : {}),
          }),
        drop: () => replica.outbox.drop(queued),
      },
      upload: async (bytes, name, type) => {
        const uploaded = await account.client.upload(account.mail.accountId, bytes, type);
        return { blobId: uploaded.blobId, type: uploaded.type, name, size: uploaded.size };
      },
      pickFiles: () => tauriShell.pickFiles(),
      readFile: (path) => tauriShell.readFile(path),
      maxUploadBytes,
      prepare: (current) => hooks.build(current),
      protect: sessionProtector({
        service: cryptoService(account),
        identities: () => identities,
        // Files of an encrypted message stay here; only a blob never seen here is downloaded.
        loadBlob: local.loader(async (blobId) => {
          const response = await account.client.download(
            account.mail.accountId,
            blobId,
            'attachment',
            'application/octet-stream',
          );
          return new Uint8Array(await response.arrayBuffer());
        }),
      }),
      local,
      // With the agreement of the person, an ordinary message carries the public key (Autocrypt).
      autocrypt: (identityId) => {
        const email = identities.find((entry) => entry.id === identityId)?.email;
        return email ? cryptoService(account).autocryptForPlain(email) : Promise.resolve(null);
      },
    },
    fields,
  );
  const uploads = new UploadQueue(account.client, account.mail.accountId, browserLedger(localStorage));
  // A reply or a forward knows the conversation it belongs to; offline only the messages opened before are there.
  const thread: AssistantMail[] =
    seed.kind === 'reply' || seed.kind === 'forward'
      ? await replica.repository
          .message(seed.emailId)
          .then((email) => (email ? replica.repository.conversation(email.threadId) : []))
          .then((emails) => emails.map(toAssistantMail))
          .catch(() => [])
      : [];
  return { session, identities, replica, hooks, uploads, local, templates, draftId: draftId ?? null, thread };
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
  return (
    <>
      <ComposeForm account={account} translator={translator} {...prepared} />
      <PassphraseDialog translator={translator} />
    </>
  );
}

const toContacts = (text: string): Contact[] =>
  parseAddressList(text).valid.map((address) => ({
    id: address.email,
    name: address.name,
    email: address.email,
  }));
const fromContacts = (contacts: readonly Contact[]) =>
  contacts.map((contact) => formatAddress({ name: contact.name, email: contact.email })).join(', ');

/** Pictures not yet uploaded are `data:` URLs in the editor; this finds them again by content. */
function pictureKey(dataUrl: string): string {
  return `${String(dataUrl.length)}:${dataUrl.slice(-64)}`;
}

const SIGNATURE_SEPARATOR = '\n\n-- \n';

function ComposeForm({
  account,
  translator,
  session,
  identities,
  hooks,
  uploads,
  local,
  templates,
  draftId,
  thread,
}: Pick<ComposeWindowProps, 'account' | 'translator'> & Prepared) {
  const t = translator.t;
  const dom = window as unknown as DomWindow;
  const editorRef = useRef<RichEditorInstance | null>(null);
  const pictures = useRef(new Map<string, DraftInlineImage>());
  const [plain, setPlain] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const jobs = useSyncExternalStore(uploads.subscribe, uploads.snapshot, uploads.snapshot);
  const signatureHtml = (entry: Identity | undefined) =>
    entry ? entry.htmlSignature || textToHtml(entry.textSignature) : '';
  const [initialHtml] = useState(() => {
    const text = session.fields.text;
    const at = text.lastIndexOf(SIGNATURE_SEPARATOR);
    if (draftId || at < 0) return textToHtml(text);
    const chosen = identities.find((entry) => entry.id === session.fields.identityId);
    const signature = signatureHtml(chosen);
    return `${textToHtml(text.slice(0, at))}${signature ? `<div class="${SIGNATURE_CLASS}">${signature}</div>` : ''}`;
  });
  const editor = useRichEditor({
    translator,
    label: t('compose.message'),
    initialHtml,
    editorRef,
    onChange: () => {
      const current = editorRef.current;
      if (current) session.update({ text: htmlToText(current.getHTML(), dom) });
    },
    onProblem: setProblem,
  });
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

  /** The message as it will be stored: pictures uploaded, HTML cleaned, plain-text alternative made. */
  hooks.build = async () => {
    const editor = editorRef.current;
    if (plain || !editor) return {};
    const clean = sanitizeOutgoingHtml(editor.getHTML(), window);
    const found = extractInlineImages(clean, dom, () => `${crypto.randomUUID()}@nexus-mail`);
    const dataUrls = [...clean.matchAll(/src="(data:image\/[^"]+)"/g)].map((match) => match[1] ?? '');
    const stored: DraftInlineImage[] = [];
    let withCids = found.html;
    for (const [index, image] of found.images.entries()) {
      const key = pictureKey(dataUrls[index] ?? '');
      let known = pictures.current.get(key);
      if (!known) {
        if (session.fields.protection?.encrypt) {
          // To be encrypted: the picture stays here and travels only inside the encrypted message.
          known = {
            blobId: local.add(image.bytes),
            type: image.type,
            name: image.name,
            size: image.bytes.length,
            cid: image.cid,
          };
        } else {
          const blob = await account.client.upload(
            account.mail.accountId,
            new Blob([image.bytes as BlobPart], { type: image.type }),
            image.type,
          );
          known = { blobId: blob.blobId, type: image.type, name: image.name, size: blob.size, cid: image.cid };
          local.remember(blob.blobId, image.bytes);
        }
        pictures.current.set(key, known);
      }
      withCids = withCids.split(`cid:${image.cid}`).join(`cid:${known.cid}`);
      stored.push(known);
    }
    const referenced = stored.filter((image) => withCids.includes(`cid:${image.cid}`));
    return {
      text: htmlToText(withCids, dom),
      html: wrapOutgoingHtml(withCids),
      inlineImages: referenced,
    };
  };

  const startUpload = (file: File) => {
    uploads.add(
      file,
      (uploaded) => {
        session.update({
          attachments: [
            ...session.fields.attachments,
            { blobId: uploaded.blobId, type: uploaded.type, name: uploaded.name, size: uploaded.size },
          ],
        });
      },
      // To be encrypted: the file is not uploaded, it waits here for the encrypted message.
      { blobs: local, only: session.fields.protection?.encrypt === true },
    );
  };

  const attach = async () => {
    try {
      for (const picked of await tauriShell.pickFiles()) {
        const bytes = await tauriShell.readFile(picked.path);
        startUpload(
          new File([bytes as BlobPart], picked.name, { type: mimeFromName(picked.name), lastModified: 0 }),
        );
      }
    } catch (error) {
      const human = describeError(error);
      setProblem(t(human.key, human.params));
    }
  };

  const uploading = jobs.some((job) => job.state === 'uploading');
  const send = (at?: Date) => {
    if (uploading) {
      setProblem(t('compose.waitForUploads'));
      return;
    }
    setProblem(null);
    void session.send(at);
  };

  const switchMode = (toPlain: boolean) => {
    const editor = editorRef.current;
    if (toPlain && editor)
      session.update({ text: htmlToText(editor.getHTML(), dom), html: undefined, inlineImages: [] });
    // Back in the formatted mode the editor shows the text typed in the plain one.
    if (!toPlain) editor?.commands.setContent(textToHtml(session.fields.text));
    setPlain(toPlain);
  };

  const applyAssistantText = (text: string, mode: 'replace' | 'insert') => {
    if (plain) {
      session.update({
        text: mode === 'replace' || !session.fields.text ? text : `${session.fields.text}\n\n${text}`,
      });
      return;
    }
    const chain = editorRef.current?.chain().focus();
    if (mode === 'replace') chain?.setContent(textToHtml(text)).run();
    else chain?.insertContent(textToHtml(text)).run();
  };

  const insertTemplate = (id: string) => {
    const template = templates.find((entry) => entry.id === id);
    if (!template) return;
    const identity = identities.find((entry) => entry.id === session.fields.identityId);
    const values = {
      name: identity?.name ?? '',
      email: identity?.email ?? '',
      recipient: session.fields.to.split(',')[0]?.trim() ?? '',
      date: new Date().toLocaleDateString(),
      subject: session.fields.subject,
    };
    if (plain) session.update({ text: `${session.fields.text}${applyTemplateText(template.text, values)}` });
    else
      editorRef.current
        ?.chain()
        .focus()
        .insertContent(applyTemplateHtml(template.html ?? textToHtml(template.text), values))
        .run();
  };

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
    // The person switched the time to take a message back off: nothing to wait for.
    if (!session.canUndo) {
      close();
      return;
    }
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

  if (status === 'sent' && session.undo && session.canUndo) {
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
        {...(!plain && editor
          ? { toolbar: <RichToolbar editor={editor} translator={translator} onProblem={setProblem} /> }
          : {})}
        label={t('mail.newMessage')}
        status={statusText}
        onSubmit={() => {
          send();
        }}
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
                const chosen = identities.find((entry) => entry.id === event.target.value);
                if (!plain && editorRef.current) setSignature(editorRef.current, signatureHtml(chosen));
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
            <ComposeProtection session={session} service={cryptoService(account)} translator={translator} />
            <details className="compose-window-options">
              <summary>{t('compose.options')}</summary>
              <Input
                label={t('compose.replyTo')}
                value={fields.replyTo ?? ''}
                onChange={(event) => {
                  session.update({ replyTo: event.target.value });
                }}
              />
              <Select
                label={t('compose.importance')}
                value={fields.importance ?? 'normal'}
                options={[
                  { value: 'high', label: t('compose.importanceHigh') },
                  { value: 'normal', label: t('compose.importanceNormal') },
                  { value: 'low', label: t('compose.importanceLow') },
                ]}
                onChange={(event) => {
                  session.update({ importance: event.target.value as Importance });
                }}
              />
              <label>
                <input
                  type="checkbox"
                  checked={fields.readReceipt ?? false}
                  onChange={(event) => {
                    session.update({ readReceipt: event.target.checked });
                  }}
                />{' '}
                {t('compose.receipt')}
              </label>
            </details>
          </>
        }
        footer={
          <>
            <Button
              variant="primary"
              loading={status === 'sending'}
              onClick={() => {
                send();
              }}
            >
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
                send(at);
              }}
            >
              {t('compose.sendLater')}
            </Button>
            {laterProblem ? <span role="alert">{t('compose.sendAtPast')}</span> : null}
            <Button onClick={() => void attach()}>{t('compose.attach')}</Button>
            {templates.length > 0 ? (
              <Select
                label={t('compose.template')}
                value=""
                options={[
                  { value: '', label: t('compose.template') },
                  ...templates.map((template) => ({ value: template.id, label: template.name })),
                ]}
                onChange={(event) => {
                  insertTemplate(event.target.value);
                }}
              />
            ) : null}
            <Button
              onClick={() => {
                switchMode(!plain);
              }}
            >
              {plain ? t('compose.richText') : t('compose.plainText')}
            </Button>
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
        {/* The text of a message that is to be encrypted is not given to the assistant (ADR-0073, ADR-0096). */}
        {fields.protection?.encrypt ? null : (
          <ComposeAssistant
            currentText={() =>
              plain ? session.fields.text : htmlToText(editorRef.current?.getHTML() ?? '', dom)
            }
            apply={applyAssistantText}
            context={thread}
            translator={translator}
          />
        )}
        <div
          className="compose-window-surface"
          onDragOver={(event) => {
            if (event.dataTransfer.types.includes('Files')) event.preventDefault();
          }}
          onDrop={(event) => {
            const files = [...event.dataTransfer.files].filter(
              (file) => !file.type.startsWith('image/') || plain,
            );
            if (files.length === 0) return;
            event.preventDefault();
            for (const file of files) startUpload(file);
          }}
        >
          {plain ? (
            <Textarea
              label={t('compose.message')}
              className="compose-window-body"
              value={fields.text}
              onChange={(event) => {
                session.update({ text: event.target.value });
              }}
              rows={14}
            />
          ) : (
            <EditorContent editor={editor} className="rich-editor-content" />
          )}
        </div>
        {problem ? (
          <p role="alert" className="compose-window-problem">
            {problem}
          </p>
        ) : null}
        {jobs.length > 0 ? (
          <ul className="compose-window-attachments" aria-label={t('compose.uploading')}>
            {jobs.map((job) => (
              <li key={job.id} className="compose-window-attachment">
                <span role={job.state === 'failed' ? 'alert' : 'status'}>
                  {job.state === 'failed'
                    ? t(job.problem === 'too-large' ? 'compose.uploadTooLarge' : 'compose.uploadFailed', {
                        name: job.file.name,
                      })
                    : t('compose.uploadProgress', {
                        name: job.file.name,
                        percent: job.total > 0 ? Math.floor((job.loaded / job.total) * 100) : 0,
                      })}
                </span>
                {job.state === 'failed' && job.problem !== 'too-large' ? (
                  <Button
                    size="sm"
                    onClick={() => {
                      uploads.retry(job.id);
                    }}
                  >
                    {t('compose.uploadRetry')}
                  </Button>
                ) : null}
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    uploads.remove(job.id);
                  }}
                >
                  {t('compose.uploadCancel')}
                </Button>
              </li>
            ))}
          </ul>
        ) : null}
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

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
