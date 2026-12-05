// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/webui/src/profile-backup.ts
// Responsibility:   Implements profile-backup.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import {
  BridgeError,
  type BrowserBridge,
  type Collection,
  type DarkVariant,
  type ProfileKind,
  type Workspace,
} from './browser-bridge.js';

/**
 * Profile backup (ADR-0055, variant with encryption and restore): the Nexus data of a profile
 * (collections with notes, workspaces, dark theme variant and profile kind) in one file encrypted
 * with the user's password. Bookmarks, passwords and history are kept by Sync and are not part of it.
 *
 * Key: PBKDF2-HMAC-SHA256 from the password with a random salt (Argon2id is not in Web Crypto and
 * the page may not load code from the network); cipher: AES-256-GCM with a random IV. The header
 * is authenticated as additional data, so a changed iteration count or salt fails like a wrong password.
 */
export const BACKUP_FORMAT = 'nexus-one-profile-backup';
export const BACKUP_VERSION = 2;
export const MIN_PASSWORD_LENGTH = 12;
/** OWASP recommendation for PBKDF2-HMAC-SHA256. */
export const KDF_ITERATIONS = 600_000;
/** Bounds accepted from a file, so a crafted header cannot stall the page or weaken the key. */
const MIN_ITERATIONS = 100_000;
const MAX_ITERATIONS = 5_000_000;
const SALT_BYTES = 16;
const IV_BYTES = 12;
const MAX_COLLECTIONS = 500;
const MAX_ITEMS = 5000;
const MAX_WORKSPACES = 50;

export type BackupErrorCode = 'invalid' | 'wrong_password' | 'password_short';

export class BackupError extends Error {
  constructor(
    readonly code: BackupErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'BackupError';
  }
}

/** What a backup carries. */
export interface BackupData {
  createdAt: string;
  profileKind: ProfileKind;
  darkVariant: DarkVariant;
  collections: Pick<Collection, 'name' | 'items'>[];
  workspaces: Pick<Workspace, 'name' | 'tabs'>[];
}

/** The file written to disk; everything except `data` is the authenticated header. */
export interface EncryptedBackup {
  format: typeof BACKUP_FORMAT;
  version: typeof BACKUP_VERSION;
  kdf: { name: 'PBKDF2'; hash: 'SHA-256'; iterations: number; salt: string };
  cipher: { name: 'AES-GCM'; iv: string };
  /** Base64 of the ciphertext with the GCM tag. */
  data: string;
}

export interface RestoreSummary {
  collections: number;
  workspaces: number;
  /** The profile kind could not be changed (managed profile) and was left as it is. */
  profileKept: boolean;
}

export function toBase64(bytes: Uint8Array): string {
  let text = '';
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    text += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
  }
  return btoa(text);
}

export function fromBase64(text: string): Uint8Array<ArrayBuffer> {
  const binary = atob(text);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function additionalData(header: Pick<EncryptedBackup, 'format' | 'version' | 'kdf' | 'cipher'>) {
  const { format, version, kdf, cipher } = header;
  const fields = [format, version, kdf.name, kdf.hash, kdf.iterations, kdf.salt, cipher.name];
  return new TextEncoder().encode([...fields, cipher.iv].join('|'));
}

async function deriveKey(
  password: string,
  salt: Uint8Array<ArrayBuffer>,
  iterations: number,
  subtle: SubtleCrypto,
): Promise<CryptoKey> {
  const material = await subtle.importKey(
    'raw',
    new TextEncoder().encode(password.normalize('NFKC')),
    'PBKDF2',
    false,
    ['deriveKey'],
  );
  return subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export function checkPassword(password: string): void {
  if ([...password].length < MIN_PASSWORD_LENGTH) {
    throw new BackupError('password_short', 'Backup password is too short');
  }
}

/** Encrypts `data` with `password`; `iterations` is lowered only by tests. */
export async function encryptBackup(
  data: BackupData,
  password: string,
  iterations = KDF_ITERATIONS,
  webCrypto: Crypto = globalThis.crypto,
): Promise<EncryptedBackup> {
  checkPassword(password);
  const salt = webCrypto.getRandomValues(new Uint8Array(SALT_BYTES));
  const iv = webCrypto.getRandomValues(new Uint8Array(IV_BYTES));
  const header = {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    kdf: { name: 'PBKDF2', hash: 'SHA-256', iterations, salt: toBase64(salt) },
    cipher: { name: 'AES-GCM', iv: toBase64(iv) },
  } as const;
  const key = await deriveKey(password, salt, iterations, webCrypto.subtle);
  const sealed = await webCrypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: additionalData(header) },
    key,
    new TextEncoder().encode(JSON.stringify(data)),
  );
  return { ...header, data: toBase64(new Uint8Array(sealed)) };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Header of a file, validated before any key work starts. */
export function parseEncryptedBackup(file: unknown): EncryptedBackup {
  const invalid = () => new BackupError('invalid', 'Not a Nexus One profile backup');
  if (!isRecord(file) || file['format'] !== BACKUP_FORMAT || file['version'] !== BACKUP_VERSION) {
    throw invalid();
  }
  const kdf = file['kdf'];
  const cipher = file['cipher'];
  if (
    !isRecord(kdf) ||
    kdf['name'] !== 'PBKDF2' ||
    kdf['hash'] !== 'SHA-256' ||
    typeof kdf['iterations'] !== 'number' ||
    !Number.isInteger(kdf['iterations']) ||
    kdf['iterations'] < MIN_ITERATIONS ||
    kdf['iterations'] > MAX_ITERATIONS ||
    typeof kdf['salt'] !== 'string' ||
    !isRecord(cipher) ||
    cipher['name'] !== 'AES-GCM' ||
    typeof cipher['iv'] !== 'string' ||
    typeof file['data'] !== 'string'
  ) {
    throw invalid();
  }
  try {
    if (fromBase64(kdf['salt']).length !== SALT_BYTES) throw invalid();
    if (fromBase64(cipher['iv']).length !== IV_BYTES) throw invalid();
    fromBase64(file['data']);
  } catch (error) {
    throw error instanceof BackupError ? error : invalid();
  }
  return file as unknown as EncryptedBackup;
}

function text(value: unknown, max: number): string | undefined {
  return typeof value === 'string' && value.length <= max ? value : undefined;
}

/** Content of a decrypted backup; anything that does not fit the format is refused whole. */
export function parseBackupData(value: unknown): BackupData {
  const invalid = () => new BackupError('invalid', 'Backup content is damaged');
  if (!isRecord(value)) throw invalid();
  const createdAt = text(value['createdAt'], 64);
  const kind = value['profileKind'];
  const variant = value['darkVariant'];
  const collections = value['collections'];
  const workspaces = value['workspaces'];
  if (
    createdAt === undefined ||
    (kind !== 'personal' && kind !== 'business' && kind !== 'family') ||
    (variant !== 'dark' && variant !== 'amoled' && variant !== 'midnight') ||
    !Array.isArray(collections) ||
    collections.length > MAX_COLLECTIONS ||
    !Array.isArray(workspaces) ||
    workspaces.length > MAX_WORKSPACES
  ) {
    throw invalid();
  }
  const parsedCollections: BackupData['collections'] = collections.map((entry: unknown) => {
    const name = isRecord(entry) ? text(entry['name'], 200) : undefined;
    const items = isRecord(entry) ? entry['items'] : undefined;
    if (!name || !Array.isArray(items) || items.length > MAX_ITEMS) throw invalid();
    return {
      name,
      items: items.map((item: unknown) => {
        const itemKind = isRecord(item) ? item['kind'] : undefined;
        const title = isRecord(item) ? text(item['title'], 2000) : undefined;
        const url = isRecord(item) ? text(item['url'], 8192) : undefined;
        const body = isRecord(item) ? text(item['text'], 1_000_000) : undefined;
        if (
          (itemKind !== 'page' && itemKind !== 'note') ||
          title === undefined ||
          url === undefined ||
          body === undefined
        ) {
          throw invalid();
        }
        const createdItem = isRecord(item) ? text(item['createdAt'], 64) : undefined;
        return {
          id: '',
          kind: itemKind,
          title,
          url,
          text: body,
          createdAt: createdItem ?? '',
        };
      }),
    };
  });
  const parsedWorkspaces: BackupData['workspaces'] = workspaces.map((entry: unknown) => {
    const name = isRecord(entry) ? text(entry['name'], 200) : undefined;
    const tabs = isRecord(entry) ? entry['tabs'] : undefined;
    if (!name || !Array.isArray(tabs) || tabs.length > 200) throw invalid();
    return {
      name,
      tabs: tabs.map((tab: unknown) => {
        const url = isRecord(tab) ? text(tab['url'], 8192) : undefined;
        const title = isRecord(tab) ? text(tab['title'], 500) : undefined;
        if (url === undefined || title === undefined) throw invalid();
        return { url, title, pinned: isRecord(tab) && tab['pinned'] === true };
      }),
    };
  });
  return {
    createdAt,
    profileKind: kind,
    darkVariant: variant,
    collections: parsedCollections,
    workspaces: parsedWorkspaces,
  };
}

/** Decrypts a backup file; a wrong password and a damaged file give the same error. */
export async function decryptBackup(
  file: unknown,
  password: string,
  webCrypto: Crypto = globalThis.crypto,
): Promise<BackupData> {
  const backup = parseEncryptedBackup(file);
  const salt = fromBase64(backup.kdf.salt);
  const key = await deriveKey(password, salt, backup.kdf.iterations, webCrypto.subtle);
  let plain: ArrayBuffer;
  try {
    plain = await webCrypto.subtle.decrypt(
      { name: 'AES-GCM', iv: fromBase64(backup.cipher.iv), additionalData: additionalData(backup) },
      key,
      fromBase64(backup.data),
    );
  } catch {
    throw new BackupError('wrong_password', 'Wrong password or damaged backup');
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(new TextDecoder().decode(plain));
  } catch {
    throw new BackupError('invalid', 'Backup content is damaged');
  }
  return parseBackupData(parsed);
}

/** Reads the Nexus data of the profile through the browser bridge. */
export async function collectBackup(bridge: BrowserBridge, now = new Date()): Promise<BackupData> {
  const [collections, workspaces, darkVariant, profileKind] = await Promise.all([
    bridge.listCollections(),
    bridge.listWorkspaces(),
    bridge.getDarkVariant(),
    bridge.getProfileKind(),
  ]);
  return {
    createdAt: now.toISOString(),
    profileKind,
    darkVariant,
    collections: collections.map(({ name, items }) => ({ name, items })),
    workspaces: workspaces.map(({ name, tabs }) => ({ name, tabs })),
  };
}

function itemKey(item: { kind: string; title: string; url: string; text: string }): string {
  return JSON.stringify([item.kind, item.title, item.url, item.text]);
}

/**
 * Puts the backup into the profile. A collection of the same name receives only the items it lacks
 * (nothing is duplicated or deleted), a workspace of the same name is replaced, the theme variant is
 * set, and the profile kind is set unless the profile is managed.
 */
export async function restoreBackup(
  bridge: BrowserBridge,
  data: BackupData,
): Promise<RestoreSummary> {
  const existing = await bridge.listCollections();
  let collections = 0;
  for (const wanted of data.collections) {
    const present = existing.find((c) => c.name === wanted.name);
    const target = present ?? (await bridge.createCollection(wanted.name));
    const known = new Set(target.items.map(itemKey));
    for (const item of wanted.items) {
      if (known.has(itemKey(item))) continue;
      known.add(itemKey(item));
      await bridge.addToCollection(target.id, {
        kind: item.kind,
        title: item.title,
        url: item.url,
        text: item.text,
      });
    }
    collections += 1;
  }
  let workspaces = 0;
  for (const workspace of data.workspaces) {
    try {
      await bridge.importWorkspace(workspace.name, workspace.tabs);
      workspaces += 1;
    } catch (error) {
      // A workspace without a web page is refused by the browser; the rest is still restored.
      if (!(error instanceof BridgeError)) throw error;
    }
  }
  await bridge.setDarkVariant(data.darkVariant);
  let profileKept = false;
  try {
    await bridge.setProfileKind(data.profileKind);
  } catch (error) {
    if (!(error instanceof BridgeError)) throw error;
    profileKept = true;
  }
  return { collections, workspaces, profileKept };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
