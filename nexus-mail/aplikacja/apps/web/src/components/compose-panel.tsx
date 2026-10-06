'use client';

import { formatAddress, forwardDraft, replyDraft } from '@nexus-mail/domain';
import type { Email, Identity } from '@nexus-mail/jmap-client';
import { useEffect, useRef, useState } from 'react';
import { checkCompose, type ComposeFields, type Composer } from '../client/composer';
import type { MessageKey } from '../i18n/messages';
import { bodyText } from './reader-pane';

export interface ComposeSeed {
  replyTo?: Email;
  all?: boolean;
  own?: string[];
  forward?: Email;
  /** A reply proposed by the assistant; it only fills the form, the user still reviews and sends. */
  draft?: { to: string[]; subject: string; text: string };
}

const AUTOSAVE_MS = 2000;

/** Initial form contents for a new message, a reply or a forward. */
export function seedFields(seed: ComposeSeed, identityId: string): ComposeFields {
  const empty: ComposeFields = { identityId, to: '', cc: '', bcc: '', subject: '', text: '' };
  if (seed.replyTo) {
    const reply = replyDraft(
      seed.replyTo,
      seed.own ?? [],
      seed.all ?? false,
      bodyText(seed.replyTo),
      (sender, date) => `${date}, ${sender}:`,
    );
    return {
      ...empty,
      to: seed.draft ? seed.draft.to.join(', ') : reply.to.map(formatAddress).join(', '),
      cc: reply.cc.map(formatAddress).join(', '),
      subject: reply.subject,
      text: seed.draft ? `${seed.draft.text}${reply.quotedText}` : reply.quotedText,
      inReplyTo: reply.inReplyTo,
      references: reply.references,
    };
  }
  if (seed.draft)
    return { ...empty, to: seed.draft.to.join(', '), subject: seed.draft.subject, text: seed.draft.text };
  if (seed.forward) {
    const forward = forwardDraft(
      seed.forward,
      bodyText(seed.forward),
      (fields) =>
        `---------- Forwarded message ----------\nFrom: ${fields.from}\nDate: ${fields.date}\nSubject: ${fields.subject}\nTo: ${fields.to}`,
    );
    return { ...empty, subject: forward.subject, text: forward.text };
  }
  return empty;
}

/**
 * Puts the identity's signature under the new text and above any quoted message, separated by the
 * standard "-- " line (RFC 3676 §4.3) that mail clients recognise and trim in replies.
 */
export function withSignature(text: string, signature: string): string {
  if (!signature.trim()) return text;
  return `\n\n-- \n${signature.trim()}${text}`;
}

export interface ComposePanelProps {
  t: Record<MessageKey, string>;
  seed: ComposeSeed;
  composer: Composer;
  identities: () => Promise<Identity[]>;
  onClose: () => void;
  onSent: (undo: () => void) => void;
  onUndone: () => void;
  /** Addresses from the contacts matching the text typed so far. */
  suggest?: (text: string) => Promise<string[]>;
  /** Uploads an attachment; omitted where attaching is not available. */
  upload?: (file: File) => Promise<Attachment>;
}

type Attachment = NonNullable<ComposeFields['attachments']>[number];

export function ComposePanel({
  t,
  seed,
  composer,
  identities,
  onClose,
  onSent,
  onUndone,
  upload,
  suggest,
}: ComposePanelProps) {
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [list, setList] = useState<Identity[]>([]);
  const [fields, setFields] = useState<ComposeFields>(() => seedFields(seed, ''));
  const [problem, setProblem] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  /** Local date and time of a scheduled send (`datetime-local`), empty to send now. */
  const [later, setLater] = useState('');
  const dirty = useRef(false);
  /** Files being uploaded or whose upload failed (these can be retried). */
  const [uploads, setUploads] = useState<{ file: File; failed: boolean }[]>([]);

  function attach(send: (file: File) => Promise<Attachment>, file: File) {
    setUploads((current) => [...current.filter((entry) => entry.file !== file), { file, failed: false }]);
    send(file)
      .then((uploaded) => {
        dirty.current = true;
        setUploads((current) => current.filter((entry) => entry.file !== file));
        setFields((current) => ({
          ...current,
          attachments: [...(current.attachments ?? []), uploaded],
        }));
      })
      .catch(() => {
        setUploads((current) =>
          current.map((entry) => (entry.file === file ? { file, failed: true } : entry)),
        );
      });
  }

  useEffect(() => {
    void identities().then((loaded) => {
      setList(loaded);
      setFields((current) => {
        if (current.identityId) return current;
        const identity = loaded[0];
        return {
          ...current,
          identityId: identity?.id ?? '',
          text: withSignature(current.text, identity?.textSignature ?? ''),
        };
      });
    });
  }, [identities]);

  useEffect(() => {
    if (!dirty.current) return undefined;
    const timer = setTimeout(() => {
      const check = checkCompose(fields, list);
      if (check.draft)
        void composer.saveDraft(check.draft).then(() => {
          setSaved(true);
        });
    }, AUTOSAVE_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [fields, list, composer]);

  const change = (key: keyof ComposeFields) => (event: { target: { value: string } }) => {
    dirty.current = true;
    setSaved(false);
    setFields({ ...fields, [key]: event.target.value });
  };

  async function send() {
    const sendAt = later ? new Date(later) : undefined;
    const check = checkCompose(fields, list);
    if (!check.draft) {
      setProblem(
        check.problem === 'invalid-recipients'
          ? `${t.recipientsInvalid} ${check.invalid.join(', ')}`
          : t.recipientsInvalid,
      );
      return;
    }
    setBusy(true);
    try {
      const { submissionId } = await composer.send(check.draft, fields.identityId, sendAt);
      dirty.current = false;
      onClose();
      onSent(() => {
        void composer.undo(submissionId).then((undone) => {
          if (undone) onUndone();
        });
      });
    } catch {
      setProblem(t.sendFailed);
    } finally {
      setBusy(false);
    }
  }

  const input = 'w-full rounded-lg border border-line bg-canvas px-3 py-2';
  return (
    <section
      role="dialog"
      aria-modal="false"
      aria-labelledby="nm-compose-title"
      className="nm-enter fixed right-6 bottom-0 flex w-[min(640px,calc(100vw-2rem))] flex-col gap-2 rounded-t-2xl border border-line bg-raised p-4 shadow-xl"
      onKeyDown={(event) => {
        if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) void send();
        if (event.key === 'Escape') onClose();
      }}
    >
      <h2 id="nm-compose-title" className="font-semibold">
        {fields.subject || t.compose}
      </h2>
      <form
        className="flex flex-col gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          void send();
        }}
      >
        <label className="flex items-center gap-2">
          <span className="w-12 text-muted">{t.from}</span>
          <select className={input} value={fields.identityId} onChange={change('identityId')}>
            {list.map((identity) => (
              <option key={identity.id} value={identity.id}>
                {formatAddress(identity)}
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
              {...(suggest ? { list: 'nm-contacts' } : {})}
              autoComplete="email"
              onChange={(event) => {
                change(key)(event);
                const last = event.target.value.split(',').at(-1)?.trim() ?? '';
                if (suggest && last.length >= 2) void suggest(last).then(setSuggestions);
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
          <input className={input} value={fields.subject} onChange={change('subject')} />
        </label>
        <textarea
          aria-label={t.compose}
          className={`${input} min-h-60`}
          value={fields.text}
          onChange={change('text')}
        />
        {upload ? (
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
                  for (const file of files) attach(upload, file);
                }}
              />
            </label>
            {uploads.map(({ file, failed }) => (
              <span
                key={`${file.name}-${String(file.lastModified)}`}
                role={failed ? 'alert' : 'status'}
                className="flex items-center gap-1 rounded-full bg-subtle px-3 py-1 text-muted"
              >
                {file.name} — {failed ? t.attachFailed : t.uploading}
                {failed ? (
                  <button
                    type="button"
                    className="font-semibold text-accent"
                    onClick={() => {
                      attach(upload, file);
                    }}
                  >
                    {t.retry}
                  </button>
                ) : null}
              </span>
            ))}
            {(fields.attachments ?? []).map((attachment) => (
              <span
                key={attachment.blobId}
                className="flex items-center gap-1 rounded-full bg-subtle px-3 py-1"
              >
                {attachment.name}
                <button
                  type="button"
                  aria-label={`${t.removeAttachment} ${attachment.name}`}
                  onClick={() => {
                    dirty.current = true;
                    setFields((current) => ({
                      ...current,
                      attachments: (current.attachments ?? []).filter(
                        (entry) => entry.blobId !== attachment.blobId,
                      ),
                    }));
                  }}
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        ) : null}
        {problem ? (
          <p role="alert" className="text-danger">
            {problem}
          </p>
        ) : null}
        <div className="flex items-center gap-2">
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
            {saved ? t.draftSaved : ''}
          </span>
          <button type="button" className="rounded-lg px-3 py-2 hover:bg-hover" onClick={onClose}>
            {t.discard}
          </button>
        </div>
      </form>
    </section>
  );
}
