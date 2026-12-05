// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/compose-panel.tsx
// Responsibility:   Implements compose-panel.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import {
  applyTemplateHtml,
  applyTemplateText,
  extractInlineImages,
  formatAddress,
  htmlToText,
  sanitizeOutgoingHtml,
  SIGNATURE_CLASS,
  textToHtml,
  wrapOutgoingHtml,
  type DomWindow,
} from '@nexus-mail/domain';
import {
  createClientTranslator,
  type CryptoService,
  describeError,
  type LocalBlobs,
  type ProtectedMessage,
  toBase64,
} from '@nexus-mail/client-core';
import { fileSize } from '@nexus-mail/design-system/web';
import {
  type DraftAttachment,
  type DraftInlineImage,
  type Identity,
  type Importance,
  JmapNetworkError,
  type MailTemplate,
} from '@nexus-mail/jmap-client';
import type { Editor } from '@tiptap/react';
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import type { AssistantMail } from '../client/assistant';
import { seedCompose, type ComposeSeed } from '../client/compose-seed';
import { checkCompose, type ComposeFields, type Composer } from '../client/composer';
import type { QueuedMessage } from '../client/queued-message';
import { useNarrow } from '../client/use-narrow';
import type { UploadQueue } from '../client/uploads';
import type { MessageKey } from '../i18n/messages';
import { ComposeAssistant } from './compose-assistant';
import { ComposeProtection } from './compose-protection';
import { useFocusTrap } from './dialog';
import { MenuButton } from './menu-button';
import { RichEditor, setSignature } from './rich-editor';

export type { ComposeSeed } from '../client/compose-seed';

const AUTOSAVE_MS = 2000;

export type { QueuedMessage };

export interface ComposePanelProps {
  t: Record<MessageKey, string>;
  locale: string;
  seed: ComposeSeed;
  composer: Composer;
  identities: () => Promise<Identity[]>;
  /** Saved templates; null when the account has none to offer. */
  templates: (() => Promise<MailTemplate[]>) | null;
  uploads: UploadQueue;
  uploadBlob: (blob: Blob, name: string) => Promise<DraftAttachment>;
  /** Address of a stored blob, to show the pictures of an opened draft. */
  blobUrl: (blobId: string, name: string, type: string) => string;
  suggest?: (text: string) => Promise<string[]>;
  online: boolean;
  /** Keeps a message in the outbox while the server cannot be reached. */
  queue: (message: QueuedMessage) => Promise<void>;
  onClose: () => void;
  onSent: (undo: (() => void) | null) => void;
  onQueued: (kind: 'send' | 'draft') => void;
  onUndone: () => void;
  /** End-to-end encryption: the keys of the person and the step that turns the form into a protected message. */
  crypto?: {
    service: CryptoService;
    protect: (fields: ComposeFields, mode: 'draft' | 'send') => Promise<ProtectedMessage | null>;
    /** Files of a message to be encrypted, kept on this computer instead of the server (ADR-0096). */
    local: LocalBlobs;
    /** The `Autocrypt` header for an ordinary message of the identity (when the person agreed), else null. */
    autocrypt: (identityId: string) => Promise<string | null>;
  };
  /** The deployment has an assistant: offers "Help me write", "Correct" and "Shorten". */
  assistant?: boolean;
  /** The conversation this message answers, for the assistant. */
  assistantContext?: AssistantMail[];
}

/** Pictures not yet uploaded are `data:` URLs in the editor; this finds them again by content. */
function pictureKey(dataUrl: string): string {
  return `${String(dataUrl.length)}:${dataUrl.slice(-64)}`;
}

export function ComposePanel(props: ComposePanelProps) {
  const { t, seed, composer } = props;
  const root = useRef<HTMLElement>(null);
  const editorRef = useRef<Editor | null>(null);
  const narrow = useNarrow();
  useFocusTrap(root, narrow);
  const dom = window as unknown as DomWindow;
  const seeded = useMemo(
    () =>
      seedCompose(
        seed,
        {
          attribution: (sender, date) => `${new Date(date).toLocaleString(props.locale)}, ${sender}:`,
          forwardHeader: (fields) =>
            `${t.forwardedMessage}\n${t.from}: ${fields.from}\n${t.date}: ${fields.date}\n${t.subject}: ${fields.subject}\n${t.to}: ${fields.to}`,
        },
        (image) => props.blobUrl(image.blobId, image.name, image.type),
        window,
      ),
    // The seed identifies one composer window and does not change during its life.
    [seed],
  );
  const [fields, setFields] = useState<ComposeFields>(seeded.fields);
  const [list, setList] = useState<Identity[] | null>(null);
  const [identitiesFailed, setIdentitiesFailed] = useState(false);
  const [plain, setPlain] = useState(false);
  const [initialHtml, setInitialHtml] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [status, setStatus] = useState<'idle' | 'saved' | 'queued'>('idle');
  const [busy, setBusy] = useState(false);
  const [later, setLater] = useState('');
  const [advanced, setAdvanced] = useState(Boolean(seeded.fields.replyTo));
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const translator = useMemo(
    () => createClientTranslator(props.locale.toLowerCase().startsWith('en') ? 'en' : 'pl', Intl.DateTimeFormat().resolvedOptions().timeZone),
    [props.locale],
  );
  const [templateList, setTemplateList] = useState<MailTemplate[] | null>(null);
  const dirty = useRef(false);
  const pictures = useRef(new Map<string, DraftInlineImage>());
  const inline = useRef<DraftInlineImage[]>(seeded.inline);
  const uploads = useSyncExternalStore(
    props.uploads.subscribe,
    props.uploads.snapshot,
    props.uploads.snapshot,
  );

  const identity = list?.find((entry) => entry.id === fields.identityId);
  const signatureHtml = (entry: Identity | undefined) =>
    entry ? entry.htmlSignature || textToHtml(entry.textSignature) : '';

  useEffect(() => {
    let cancelled = false;
    props.identities().then(
      (loaded) => {
        if (cancelled) return;
        const wanted = seed.edit?.from?.[0]?.email.toLowerCase();
        const chosen = loaded.find((entry) => entry.email.toLowerCase() === wanted) ?? loaded[0];
        setList(loaded);
        setFields((current) => ({ ...current, identityId: current.identityId || (chosen?.id ?? '') }));
        const signature = signatureHtml(chosen);
        const block = signature && !seed.edit ? `<div class="${SIGNATURE_CLASS}">${signature}</div>` : '';
        const at = seed.edit ? seeded.html.length : seeded.signatureAt;
        setInitialHtml(`${seeded.html.slice(0, at)}${block}${seeded.html.slice(at)}`);
      },
      () => {
        if (!cancelled) setIdentitiesFailed(true);
      },
    );
    return () => {
      cancelled = true;
    };
  }, []);

  // The files kept on this computer belong to this window only.
  useEffect(
    () => () => {
      props.crypto?.local.clear();
    },
    [],
  );

  useEffect(() => {
    props.templates?.().then(setTemplateList, () => {
      setTemplateList([]);
    });
  }, []);

  function touch(patch: Partial<ComposeFields>) {
    dirty.current = true;
    setStatus('idle');
    setFields((current) => ({ ...current, ...patch }));
  }

  /** The message as it will be stored: pictures uploaded, HTML cleaned, plain-text alternative made. */
  async function build(): Promise<ComposeFields> {
    const built = await buildContent();
    if (!props.crypto) return built;
    const chosen = built.protection;
    let result = built;
    if (!chosen?.encrypt) {
      // Encryption is off: files kept only on this computer go to the server the ordinary way now.
      const released = await props.crypto.local.release(
        { attachments: built.attachments ?? [], inlineImages: built.inlineImages },
        (bytes, name, type) => props.uploadBlob(new Blob([bytes as BlobPart], { type }), name),
      );
      if (released) result = { ...result, ...released };
    }
    if (!(chosen && (chosen.encrypt || chosen.sign))) {
      // With the agreement of the person, an ordinary message carries the public key (Autocrypt).
      const header = await props.crypto.autocrypt(built.identityId).catch(() => null);
      result = { ...result, autocrypt: header ?? undefined };
    }
    return result;
  }

  async function buildContent(): Promise<ComposeFields> {
    const editor = editorRef.current;
    if (plain || !editor) return fields;
    let html = editor.getHTML();
    for (const image of inline.current)
      html = html.split(props.blobUrl(image.blobId, image.name, image.type)).join(`cid:${image.cid}`);
    const clean = sanitizeOutgoingHtml(html, window);
    const found = extractInlineImages(clean, dom, () => `${crypto.randomUUID()}@nexus-mail`);
    const dataUrls = [...clean.matchAll(/src="(data:image\/[^"]+)"/g)].map((match) => match[1] ?? '');
    const uploaded: DraftInlineImage[] = [];
    let withCids = found.html;
    for (const [index, image] of found.images.entries()) {
      const key = pictureKey(dataUrls[index] ?? '');
      let stored = pictures.current.get(key);
      if (!stored) {
        if (fields.protection?.encrypt && props.crypto) {
          // To be encrypted: the picture stays here and travels only inside the encrypted message.
          stored = {
            blobId: props.crypto.local.add(image.bytes),
            type: image.type,
            name: image.name,
            size: image.bytes.length,
            cid: image.cid,
          };
        } else {
          const blob = await props.uploadBlob(
            new Blob([image.bytes as BlobPart], { type: image.type }),
            image.name,
          );
          stored = { ...blob, cid: image.cid };
          props.crypto?.local.remember(blob.blobId, image.bytes);
        }
        pictures.current.set(key, stored);
      }
      withCids = withCids.split(`cid:${image.cid}`).join(`cid:${stored.cid}`);
      uploaded.push(stored);
    }
    const referenced = [...inline.current, ...uploaded].filter((image) =>
      withCids.includes(`cid:${image.cid}`),
    );
    return {
      ...fields,
      text: htmlToText(withCids, dom),
      html: wrapOutgoingHtml(withCids),
      inlineImages: referenced,
    };
  }

  useEffect(() => {
    if (!dirty.current) return undefined;
    const timer = setTimeout(() => {
      void autosave();
    }, AUTOSAVE_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [fields]);

  /** The protected form of the message when the person chose encryption or a signature; null for an ordinary one. */
  async function protectedForm(built: ComposeFields, mode: 'draft' | 'send'): Promise<ProtectedMessage | null> {
    return props.crypto ? props.crypto.protect(built, mode) : null;
  }

  /** What the outbox may keep of a protected message: the envelope, not the text. */
  function withoutContent(built: ComposeFields): ComposeFields {
    const { html: _html, attachments: _attachments, inlineImages: _inline, ...rest } = built;
    return { ...rest, text: '' };
  }

  function sealedOf(sealed: ProtectedMessage): NonNullable<QueuedMessage['sealed']> {
    return { message: toBase64(sealed.message), from: sealed.from, recipients: sealed.recipients };
  }

  async function autosave(): Promise<void> {
    try {
      const built = await build();
      const check = checkCompose(built, list ?? []);
      if (!check.draft) return;
      // An encrypted draft is stored as bytes, encrypted for the sender alone; a failure to protect it stores nothing.
      const sealed = await protectedForm(built, 'draft');
      if (sealed) await composer.saveRawDraft(sealed.message);
      else await composer.saveDraft(check.draft);
      setStatus('saved');
    } catch (error) {
      if (!(error instanceof JmapNetworkError)) return;
      const built = await build();
      const draftId = composer.savedDraft;
      const sealed = await protectedForm(built, 'draft').catch(() => null);
      if (props.crypto && built.protection?.encrypt && !sealed) return;
      await props.queue({
        kind: 'draft',
        fields: sealed ? withoutContent(built) : built,
        identityId: fields.identityId,
        ...(draftId ? { draftId } : {}),
        ...(sealed ? { sealed: sealedOf(sealed) } : {}),
      });
      setStatus('queued');
    }
  }

  async function send() {
    const sendAt = later ? new Date(later) : undefined;
    setBusy(true);
    setProblem(null);
    try {
      const built = await build();
      const check = checkCompose(built, list ?? []);
      if (!check.draft) {
        setProblem(
          check.problem === 'invalid-recipients'
            ? `${t.recipientsInvalid} ${check.invalid.join(', ')}`
            : t.recipientsInvalid,
        );
        return;
      }
      if (uploads.some((job) => job.state === 'uploading')) {
        setProblem(t.waitForUploads);
        return;
      }
      let sealed: ProtectedMessage | null = null;
      try {
        sealed = await protectedForm(built, 'send');
      } catch (error) {
        const human = describeError(error);
        setProblem(translator.t(human.key, human.params));
        return;
      }
      try {
        if (!props.online) throw new JmapNetworkError(new Error('offline'));
        const { submissionId } = sealed
          ? await composer.sendRaw(sealed.message, {
              identityId: fields.identityId,
              from: sealed.from,
              recipients: sealed.recipients,
              ...(sendAt ? { sendAt } : {}),
            })
          : await composer.send(check.draft, fields.identityId, sendAt);
        dirty.current = false;
        props.onClose();
        props.onSent(
          composer.canUndo
            ? () => {
                void composer.undo(submissionId).then((undone) => {
                  if (undone) props.onUndone();
                });
              }
            : null,
        );
      } catch (error) {
        if (!(error instanceof JmapNetworkError)) throw error;
        await props.queue({
          kind: 'send',
          fields: sealed ? withoutContent(built) : built,
          identityId: fields.identityId,
          ...(composer.savedDraft ? { draftId: composer.savedDraft } : {}),
          ...(sendAt ? { sendAt: sendAt.toISOString() } : {}),
          ...(sealed ? { sealed: sealedOf(sealed) } : {}),
        });
        dirty.current = false;
        props.onClose();
        props.onQueued('send');
      }
    } catch {
      setProblem(t.sendFailed);
    } finally {
      setBusy(false);
    }
  }

  async function close() {
    if (dirty.current) await autosave();
    props.onClose();
  }

  async function discard() {
    try {
      await composer.discard();
    } catch (error) {
      if (!(error instanceof JmapNetworkError)) setProblem(t.sendFailed);
    }
    props.onClose();
  }

  function insertTemplate(template: MailTemplate) {
    const values = {
      name: identity?.name ?? '',
      email: identity?.email ?? '',
      recipient: fields.to.split(',')[0]?.trim() ?? '',
      date: new Date().toLocaleDateString(props.locale),
      subject: fields.subject,
    };
    dirty.current = true;
    if (plain) touch({ text: `${fields.text}${applyTemplateText(template.text, values)}` });
    else
      editorRef.current
        ?.chain()
        .focus()
        .insertContent(applyTemplateHtml(template.html ?? textToHtml(template.text), values))
        .run();
  }

  function applyAssistantText(text: string, mode: 'replace' | 'insert') {
    dirty.current = true;
    if (plain) {
      touch({ text: mode === 'replace' || !fields.text ? text : `${fields.text}\n\n${text}` });
      return;
    }
    const chain = editorRef.current?.chain().focus();
    if (mode === 'replace') chain?.setContent(textToHtml(text)).run();
    else chain?.insertContent(textToHtml(text)).run();
  }

  function switchMode(toPlain: boolean) {
    const editor = editorRef.current;
    if (toPlain && editor) touch({ text: htmlToText(editor.getHTML(), dom) });
    else if (!toPlain) setInitialHtml(textToHtml(fields.text));
    setPlain(toPlain);
  }

  const input = 'w-full rounded-lg border border-line bg-canvas px-3 py-2';
  const attachments = fields.attachments ?? [];
  return (
    <section
      ref={root}
      role="dialog"
      aria-modal={narrow}
      aria-labelledby="nm-compose-title"
      tabIndex={-1}
      className={`nm-enter fixed z-30 flex flex-col gap-2 border border-line bg-raised p-4 shadow-xl max-lg:inset-0 max-lg:overflow-y-auto lg:right-6 lg:bottom-0 lg:max-h-[92vh] lg:w-[min(720px,calc(100vw-2rem))] lg:overflow-y-auto lg:rounded-t-2xl`}
      onKeyDown={(event) => {
        if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) void send();
        if (event.key === 'Escape') void close();
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <h2 id="nm-compose-title" className="font-semibold">
          {fields.subject || t.compose}
        </h2>
        <button
          type="button"
          aria-label={t.closeSaveDraft}
          className="rounded-lg px-2 py-1 hover:bg-hover"
          onClick={() => void close()}
        >
          <span aria-hidden="true">×</span>
        </button>
      </div>
      {identitiesFailed ? (
        <p role="alert" className="text-danger">
          {t.identitiesUnavailable}
        </p>
      ) : list === null ? (
        <p role="status" className="text-muted">
          {t.loading}
        </p>
      ) : list.length === 0 ? (
        <p role="alert" className="text-danger">
          {t.noIdentity}
        </p>
      ) : (
        <form
          className="flex flex-col gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            void send();
          }}
        >
          <label className="flex items-center gap-2">
            <span className="w-12 text-muted">{t.from}</span>
            <select
              className={input}
              value={fields.identityId}
              onChange={(event) => {
                touch({ identityId: event.target.value });
                const chosen = list.find((entry) => entry.id === event.target.value);
                if (editorRef.current && !seed.edit) setSignature(editorRef.current, signatureHtml(chosen));
              }}
            >
              {list.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {formatAddress(entry)}
                </option>
              ))}
            </select>
          </label>
          {(['to', 'cc', 'bcc'] as const).map((key) => (
            <label key={key} className="flex items-center gap-2">
              <span className="w-12 text-muted">{t[key]}</span>
              <input
                className={input}
                value={fields[key]}
                {...(props.suggest ? { list: 'nm-contacts' } : {})}
                autoComplete="email"
                {...(key === 'to' ? { 'data-autofocus': true } : {})}
                onChange={(event) => {
                  touch({ [key]: event.target.value });
                  const last = event.target.value.split(',').at(-1)?.trim() ?? '';
                  if (props.suggest && last.length >= 2) void props.suggest(last).then(setSuggestions);
                }}
              />
            </label>
          ))}
          <datalist id="nm-contacts">
            {suggestions.map((address) => (
              <option key={address} value={address} />
            ))}
          </datalist>
          <label className="flex items-center gap-2">
            <span className="w-12 text-muted">{t.subject}</span>
            <input
              className={input}
              value={fields.subject}
              onChange={(event) => {
                touch({ subject: event.target.value });
              }}
            />
          </label>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              aria-expanded={advanced}
              className="text-accent"
              onClick={() => {
                setAdvanced(!advanced);
              }}
            >
              {t.messageOptions}
            </button>
            <MenuButton
              label={t.templates}
              items={(templateList ?? []).map((template) => ({ id: template.id, label: template.name }))}
              disabled={props.templates === null}
              onSelect={(id) => {
                const template = templateList?.find((entry) => entry.id === id);
                if (template) insertTemplate(template);
              }}
            />
            <button
              type="button"
              aria-pressed={plain}
              className="text-accent"
              onClick={() => {
                switchMode(!plain);
              }}
            >
              {plain ? t.richText : t.plainText}
            </button>
          </div>
          {advanced ? (
            <div className="flex flex-wrap items-end gap-3 rounded-lg bg-subtle p-3">
              <label className="flex flex-col gap-1">
                <span className="text-muted">{t.replyTo}</span>
                <input
                  className={input}
                  value={fields.replyTo ?? ''}
                  onChange={(event) => {
                    touch({ replyTo: event.target.value });
                  }}
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-muted">{t.importance}</span>
                <select
                  className={input}
                  value={fields.importance ?? 'normal'}
                  onChange={(event) => {
                    touch({ importance: event.target.value as Importance });
                  }}
                >
                  <option value="high">{t.importanceHigh}</option>
                  <option value="normal">{t.importanceNormal}</option>
                  <option value="low">{t.importanceLow}</option>
                </select>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={fields.readReceipt ?? false}
                  onChange={(event) => {
                    touch({ readReceipt: event.target.checked });
                  }}
                />
                <span>{t.requestReceipt}</span>
              </label>
            </div>
          ) : null}
          {props.crypto ? (
            <ComposeProtection
              translator={translator}
              service={props.crypto.service}
              protection={fields.protection}
              recipients={[fields.to, fields.cc, fields.bcc].join(',')}
              onChange={(protection) => {
                touch({ protection });
              }}
            />
          ) : null}
          {/* The text of a message that is to be encrypted is not given to the assistant (ADR-0073, ADR-0096). */}
          {props.assistant && !fields.protection?.encrypt ? (
            <ComposeAssistant
              t={t}
              context={props.assistantContext ?? []}
              currentText={() => (plain ? fields.text : htmlToText(editorRef.current?.getHTML() ?? '', dom))}
              apply={applyAssistantText}
            />
          ) : null}
          {plain ? (
            <textarea
              aria-label={t.messageBody}
              className={`${input} min-h-60`}
              value={fields.text}
              onChange={(event) => {
                touch({ text: event.target.value });
              }}
            />
          ) : initialHtml === null ? null : (
            <RichEditor
              t={t}
              initialHtml={initialHtml}
              editorRef={editorRef}
              onChange={() => {
                dirty.current = true;
                setStatus('idle');
                setFields((current) => ({ ...current }));
              }}
              onProblem={setProblem}
            />
          )}
          <div className="flex flex-wrap items-center gap-2">
            <label className="cursor-pointer rounded-lg px-3 py-1 text-accent hover:bg-hover">
              {t.attach}
              <input
                type="file"
                multiple
                className="nm-sr-only"
                onChange={(event) => {
                  const files = [...(event.target.files ?? [])];
                  event.target.value = '';
                  for (const file of files)
                    props.uploads.add(
                      file,
                      (uploaded) => {
                        dirty.current = true;
                        setFields((current) => ({
                          ...current,
                          attachments: [
                            ...(current.attachments ?? []),
                            {
                              blobId: uploaded.blobId,
                              type: uploaded.type,
                              name: uploaded.name,
                              size: uploaded.size,
                            },
                          ],
                        }));
                      },
                      // To be encrypted: the file is not uploaded, it waits here for the encrypted message.
                      props.crypto
                        ? { blobs: props.crypto.local, only: fields.protection?.encrypt === true }
                        : undefined,
                    );
                }}
              />
            </label>
            {uploads.map((job) => (
              <span
                key={job.id}
                role={job.state === 'failed' ? 'alert' : 'status'}
                className="flex items-center gap-2 rounded-full bg-subtle px-3 py-1"
              >
                {job.file.name} —{' '}
                {job.state === 'failed' ? (
                  job.problem === 'too-large' ? (
                    t.attachTooLarge
                  ) : (
                    t.attachFailed
                  )
                ) : (
                  <progress
                    max={job.total}
                    value={job.loaded}
                    aria-label={`${t.uploading} ${job.file.name}`}
                  />
                )}
                {job.problem === 'failed' ? (
                  <button
                    type="button"
                    className="font-semibold text-accent"
                    onClick={() => {
                      props.uploads.retry(job.id);
                    }}
                  >
                    {t.retry}
                  </button>
                ) : null}
                <button
                  type="button"
                  aria-label={`${t.cancel} ${job.file.name}`}
                  onClick={() => {
                    props.uploads.remove(job.id);
                  }}
                >
                  <span aria-hidden="true">×</span>
                </button>
              </span>
            ))}
            {attachments.map((attachment) => (
              <span
                key={attachment.blobId}
                className="flex items-center gap-1 rounded-full bg-subtle px-3 py-1"
              >
                {attachment.name}{' '}
                <span className="text-muted">{fileSize(attachment.size, props.locale)}</span>
                <button
                  type="button"
                  aria-label={`${t.removeAttachment} ${attachment.name}`}
                  onClick={() => {
                    touch({ attachments: attachments.filter((entry) => entry.blobId !== attachment.blobId) });
                  }}
                >
                  <span aria-hidden="true">×</span>
                </button>
              </span>
            ))}
          </div>
          {!props.online ? (
            <p role="status" className="text-muted">
              {t.composeOffline}
            </p>
          ) : null}
          {problem ? (
            <p role="alert" className="text-danger">
              {problem}
            </p>
          ) : null}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="submit"
              disabled={busy}
              className="rounded-xl bg-accent px-5 py-2 font-semibold text-on-accent disabled:opacity-50"
            >
              {later ? t.schedule : t.send}
            </button>
            <label className="flex items-center gap-2">
              <span className="text-muted">{t.sendLater}</span>
              <input
                type="datetime-local"
                value={later}
                className="rounded-lg border border-line bg-canvas px-2 py-1"
                onChange={(event) => {
                  setLater(event.target.value);
                }}
              />
            </label>
            <span className="ml-auto text-muted" role="status">
              {status === 'saved' ? t.draftSaved : status === 'queued' ? t.draftSavedLocally : ''}
            </span>
            <button
              type="button"
              className="rounded-lg px-3 py-2 hover:bg-hover"
              onClick={() => void discard()}
            >
              {t.discard}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
