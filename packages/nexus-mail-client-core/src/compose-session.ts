// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/compose-session.ts
// Responsibility:   Implements compose-session.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { type Identity, JmapNetworkError } from '@nexus-mail/jmap-client';
import { type AttachmentRef, type ComposeFields, type Composer, isBlank, toDraftInput } from './composer.js';
import { toBase64 } from './bytes.js';
import { CryptoError } from './crypto/types.js';
import type { LocalBlobs } from './local-blobs.js';
import { describeError, type HumanError, NeedsConnectionError } from './errors.js';

/** A file the person chose to attach, as the platform picker describes it. */
export interface PickedFile {
  path: string;
  name: string;
  size: number;
  /** Media type when the picker knows it; otherwise it follows from the file name. */
  type?: string | undefined;
}

/** `queued`: there is no connection, so the message waits in the outbox of this device and goes out by itself later. */
export type ComposeStatus = 'editing' | 'saving' | 'saved' | 'sending' | 'sent' | 'queued' | 'failed';

/** Keeps a message of this session in the outbox of the device while the server cannot be reached. */
export interface ComposeQueue {
  keep: (message: {
    kind: 'send' | 'draft';
    fields: ComposeFields;
    sendAt?: string;
    /** The protected bytes of an encrypted or signed message (base64) and its envelope. */
    sealed?: { message: string; from: string; recipients: string[] };
  }) => Promise<void>;
  /** Forgets what was kept: the message went out, or the person discarded it. */
  drop: () => Promise<void>;
}

/** A message in its protected form: the bytes of the whole message and who the envelope names. */
export interface ProtectedMessage {
  message: Uint8Array;
  from: string;
  recipients: string[];
}

export interface ComposeDependencies {
  composer: Pick<Composer, 'saveDraft' | 'saveRawDraft' | 'send' | 'sendRaw' | 'undo' | 'discard' | 'canUndo'>;
  identities: readonly Identity[];
  /** Uploads the bytes as a blob of the account and returns the attachment that refers to it. */
  upload: (bytes: Uint8Array, name: string, type: string) => Promise<AttachmentRef>;
  pickFiles: () => Promise<PickedFile[]>;
  readFile: (path: string) => Promise<Uint8Array>;
  /** `maxSizeUpload` of the server session. */
  maxUploadBytes: number;
  /** Outbox of the device; without it a lost connection is an error of the screen. */
  queue?: ComposeQueue;
  /**
   * Called before the form is stored or sent: lets the HTML editor render its content into the fields
   * (HTML, plain-text alternative, inline pictures uploaded as parts of the message).
   */
  prepare?: (fields: ComposeFields) => Promise<Partial<ComposeFields>>;
  /**
   * Builds the encrypted or signed form of the message (OpenPGP or S/MIME) when the person chose protection; null for an
   * ordinary message. A draft is protected for the sender alone. An error (no key, a recipient without a key, the
   * passphrase refused) is shown as the reason the message was not stored or sent.
   */
  protect?: (fields: ComposeFields, mode: 'draft' | 'send') => Promise<ProtectedMessage | null>;
  /**
   * Files that stay on this device while the message is to be encrypted (ADR-0096). Without it every attachment is
   * uploaded at once, as before.
   */
  local?: LocalBlobs;
  /** The `Autocrypt` header for an ordinary message of the identity, when the person agreed to send their key. */
  autocrypt?: (identityId: string) => Promise<string | null>;
  /** Runs `work` after a pause and returns a function that cancels it. */
  schedule?: (work: () => void, milliseconds: number) => () => void;
}

export const AUTOSAVE_DELAY_MS = 3000;

const MEDIA_TYPES: Record<string, string> = {
  pdf: 'application/pdf',
  txt: 'text/plain',
  csv: 'text/csv',
  html: 'text/html',
  json: 'application/json',
  zip: 'application/zip',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  heic: 'image/heic',
  svg: 'image/svg+xml',
  mp3: 'audio/mpeg',
  mp4: 'video/mp4',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  ics: 'text/calendar',
  eml: 'message/rfc822',
};

/** Media type from the extension of a file name; unknown extensions are plain binary data. */
export function mimeFromName(name: string): string {
  const extension = name.includes('.') ? name.slice(name.lastIndexOf('.') + 1).toLowerCase() : '';
  return MEDIA_TYPES[extension] ?? 'application/octet-stream';
}

const timer = (work: () => void, milliseconds: number) => {
  const id = setTimeout(work, milliseconds);
  return () => {
    clearTimeout(id);
  };
};

/**
 * One message being written: the form, its autosave as a draft, attachments uploaded as blobs, sending
 * with the undo window. The screen only shows `fields`, `status` and `error` and calls the methods.
 */
export class ComposeSession {
  fields: ComposeFields;
  status: ComposeStatus = 'editing';
  error: HumanError | null = null;
  /** The send that can still be cancelled. */
  undo: { submissionId: string; releaseAt: Date } | null = null;

  /** False when the person switched the time to take a sent message back off: nothing waits, "Undo" is not offered. */
  get canUndo(): boolean {
    return this.deps.composer.canUndo;
  }
  private cancelAutosave: (() => void) | null = null;
  private queue: Promise<unknown> = Promise.resolve();
  private readonly listeners = new Set<() => void>();
  private readonly schedule: NonNullable<ComposeDependencies['schedule']>;

  constructor(
    private readonly deps: ComposeDependencies,
    initial: ComposeFields,
  ) {
    this.fields = initial;
    this.schedule = deps.schedule ?? timer;
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private publish(status: ComposeStatus, error: HumanError | null = null): void {
    this.status = status;
    this.error = error;
    for (const listener of this.listeners) listener();
  }

  /** Runs work one after another, so an autosave never overlaps the save of a send. */
  private serial<T>(work: () => Promise<T>): Promise<T> {
    const run = this.queue.then(work, work);
    this.queue = run.catch(() => undefined);
    return run;
  }

  update(patch: Partial<ComposeFields>): void {
    this.fields = { ...this.fields, ...patch };
    this.cancelAutosave?.();
    this.cancelAutosave = null;
    if (isBlank(this.fields)) {
      this.publish('editing');
      return;
    }
    this.cancelAutosave = this.schedule(() => {
      void this.saveNow();
    }, AUTOSAVE_DELAY_MS);
    this.publish('editing');
  }

  /** Saves the form as a draft. A form with invalid addresses is not a draft yet: it waits, without an error. */
  saveNow(): Promise<void> {
    this.cancelAutosave?.();
    this.cancelAutosave = null;
    return this.serial(async () => {
      if (isBlank(this.fields)) return;
      this.publish('saving');
      let sealed: ProtectedMessage | null = null;
      try {
        await this.prepareFields();
        const draft = toDraftInput(this.fields, this.deps.identities, { forDraft: true });
        sealed = await this.deps.protect?.(this.fields, 'draft') ?? null;
        if (sealed) await this.deps.composer.saveRawDraft(sealed.message);
        else await this.deps.composer.saveDraft(draft);
        this.publish('saved');
      } catch (error) {
        if (error instanceof JmapNetworkError && this.deps.queue) {
          await this.keepForLater('draft', undefined, sealed);
          return;
        }
        this.publish('failed', describeError(error));
      }
    });
  }

  private async prepareFields(): Promise<void> {
    if (this.deps.prepare) this.fields = { ...this.fields, ...(await this.deps.prepare(this.fields)) };
    const chosen = this.fields.protection;
    if (this.deps.local && !chosen?.encrypt) {
      // Encryption is off: files kept only on this device go to the server the ordinary way now.
      const released = await this.deps.local.release(this.fields, this.deps.upload);
      if (released) this.fields = { ...this.fields, ...released };
    }
    if (this.deps.autocrypt && !(chosen && (chosen.encrypt || chosen.sign))) {
      const header = await this.deps.autocrypt(this.fields.identityId).catch(() => null);
      this.fields = { ...this.fields, autocrypt: header ?? undefined };
    }
  }

  /** Puts the message in the outbox of the device; a failure of the outbox itself is shown as any other. */
  private async keepForLater(kind: 'send' | 'draft', sendAt?: Date, given?: ProtectedMessage | null): Promise<boolean> {
    try {
      let sealed = given ?? null;
      const chosen = this.fields.protection;
      if (!sealed && chosen && (chosen.encrypt || (kind === 'send' && chosen.sign))) {
        // The connection failed before the protected form existed. A message meant to be encrypted or signed must not
        // wait as plain text (it would go out unprotected later), so it is protected now or not kept at all.
        sealed = (await this.deps.protect?.(this.fields, kind === 'send' ? 'send' : 'draft')) ?? null;
        if (!sealed) throw new CryptoError('unsupported', ['protect']);
      }
      // Files kept only on this device cannot wait in the outbox of a message that is not encrypted: they have to be
      // uploaded first, and that needs the connection.
      if (!sealed && this.deps.local?.hasLocal(this.fields)) throw new NeedsConnectionError();
      await this.deps.queue?.keep({
        kind,
        // A protected message waits as its protected bytes only: the plain text must not stay in the outbox.
        fields: sealed ? { ...this.fields, text: '', ...(this.fields.html !== undefined ? { html: '' } : {}) } : this.fields,
        ...(sealed
          ? { sealed: { message: toBase64(sealed.message), from: sealed.from, recipients: sealed.recipients } }
          : {}),
        ...(sendAt ? { sendAt: sendAt.toISOString() } : {}),
      });
      this.publish('queued');
      return true;
    } catch (error) {
      this.publish('failed', describeError(error));
      return false;
    }
  }

  async attach(): Promise<void> {
    try {
      await this.attachPicked(await this.deps.pickFiles());
    } catch (error) {
      this.publish('failed', describeError(error));
    }
  }

  /** Attaches files chosen elsewhere (the photo library, the share sheet). */
  async attachPicked(files: readonly PickedFile[]): Promise<void> {
    try {
      for (const file of files) {
        if (file.size > this.deps.maxUploadBytes) {
          this.publish('failed', { key: 'errors.tooLarge', retry: false, signIn: false });
          continue;
        }
        const bytes = await this.deps.readFile(file.path);
        const type = file.type ?? mimeFromName(file.name);
        let attached: AttachmentRef;
        if (this.deps.local && this.fields.protection?.encrypt) {
          // To be encrypted: the file stays here and travels only inside the encrypted message.
          attached = { blobId: this.deps.local.add(bytes), type, name: file.name, size: bytes.length };
        } else {
          attached = await this.deps.upload(bytes, file.name, type);
          this.deps.local?.remember(attached.blobId, bytes);
        }
        this.update({ attachments: [...this.fields.attachments, attached] });
      }
    } catch (error) {
      this.publish('failed', describeError(error));
    }
  }

  removeAttachment(blobId: string): void {
    this.update({
      attachments: this.fields.attachments.filter((attachment) => attachment.blobId !== blobId),
    });
  }

  async send(sendAt?: Date): Promise<boolean> {
    this.cancelAutosave?.();
    this.cancelAutosave = null;
    return this.serial(async () => {
      let draft;
      let sealed: ProtectedMessage | null;
      try {
        await this.prepareFields();
        draft = toDraftInput(this.fields, this.deps.identities);
        sealed = (await this.deps.protect?.(this.fields, 'send')) ?? null;
      } catch (error) {
        this.publish('failed', describeError(error));
        return false;
      }
      this.publish('sending');
      try {
        this.undo = sealed
          ? await this.deps.composer.sendRaw(sealed.message, {
              identityId: this.fields.identityId,
              from: sealed.from,
              recipients: sealed.recipients,
              ...(sendAt ? { sendAt } : {}),
            })
          : await this.deps.composer.send(draft, this.fields.identityId, sendAt);
        await this.deps.queue?.drop().catch(() => undefined);
        this.publish('sent');
        return true;
      } catch (error) {
        if (error instanceof JmapNetworkError && this.deps.queue) return this.keepForLater('send', sendAt, sealed);
        this.publish('failed', describeError(error));
        return false;
      }
    });
  }

  /** Cancels the waiting send; the message is back in the form and in Drafts. */
  async undoSend(): Promise<boolean> {
    const pending = this.undo;
    if (!pending) return false;
    return this.serial(async () => {
      try {
        const cancelled = await this.deps.composer.undo(pending.submissionId);
        if (cancelled) {
          this.undo = null;
          this.publish('saved');
        }
        return cancelled;
      } catch (error) {
        this.publish('failed', describeError(error));
        return false;
      }
    });
  }

  async discard(): Promise<void> {
    this.cancelAutosave?.();
    this.cancelAutosave = null;
    await this.serial(async () => {
      try {
        await this.deps.composer.discard();
        await this.deps.queue?.drop().catch(() => undefined);
      } catch (error) {
        this.publish('failed', describeError(error));
      }
    });
  }

  dispose(): void {
    this.cancelAutosave?.();
    this.cancelAutosave = null;
    this.deps.local?.clear();
    this.listeners.clear();
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
