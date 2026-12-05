// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/external-accounts/external-accounts.service.ts
// Responsibility:   Implements external-accounts.service.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { Inject, Injectable } from '@nestjs/common';
import {
  type DiscoveredSetup,
  ConnectorError,
  type ExternalAccountKind,
  type Folder,
  type MailProvider,
  type MessageAction,
  type MessageDetail,
  type MessageQuery,
  type MessageSummary,
  type OutgoingMessage,
  type Page,
  authorizationUrl,
  pkcePair,
  type StoredAccount,
  type StoredCredentials,
  type TokenSet,
} from '@nexus-mail/mail-connectors';
import { randomBytes, randomUUID } from 'node:crypto';
import { APP_CONFIG, type AppConfig } from '../config.js';
import { ControlPlaneStore } from '../database/store.js';
import { DomainProblem } from '../problem.js';
import { CLOCK, type Clock } from '../tokens.js';
import { type ExternalAccountRow, ExternalAccountsStore } from './external-accounts.store.js';
import { EXTERNAL_MAIL, type ExternalMailRuntime } from './runtime.js';
import type { PasswordAccountInput } from './schemas.js';

const OAUTH_REQUEST_TTL_MS = 10 * 60 * 1000;
const DISCOVERY_WINDOW_MS = 60 * 1000;
const DISCOVERY_LIMIT = 20;
const INBOX_CACHE_MS = 5 * 60 * 1000;
const PER_ACCOUNT_PAGE_MAX = 25;

export interface ExternalAccountView {
  id: string;
  kind: ExternalAccountKind;
  email: string;
  displayName: string;
  status: 'active' | 'reauth_required';
}

export interface ExternalCapabilities {
  enabled: boolean;
  maxAccounts: number;
  providers: { imap: boolean; ews: boolean; gmail: boolean; microsoft: boolean };
}

export interface UnifiedItem extends MessageSummary {
  accountId: string;
}

export interface UnifiedPage {
  items: UnifiedItem[];
  next: string | null;
  failed: { accountId: string; reason: 'auth' | 'unreachable' | 'other' }[];
}

type UnifiedCursor = Record<string, string | null>;

function view(row: ExternalAccountRow): ExternalAccountView {
  return {
    id: row.id,
    kind: row.kind,
    email: row.email,
    displayName: row.displayName,
    status: row.status,
  };
}

function encodeCursor(cursor: UnifiedCursor): string {
  return Buffer.from(JSON.stringify(cursor), 'utf8').toString('base64url');
}

function decodeCursor(value: string | undefined): UnifiedCursor {
  if (!value) return {};
  try {
    const parsed: unknown = JSON.parse(Buffer.from(value, 'base64url').toString('utf8'));
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) throw new Error('shape');
    const result: UnifiedCursor = {};
    for (const [key, entry] of Object.entries(parsed as Record<string, unknown>)) {
      if (entry === null || typeof entry === 'string') result[key] = entry;
    }
    return result;
  } catch {
    throw new DomainProblem(400, 'invalid-cursor', 'The page cursor is not valid');
  }
}

/** Accounts at other providers (ADR-0070): storage, sign-in flows and mail access for the signed-in person. */
@Injectable()
export class ExternalAccountsService {
  private readonly discoveryCalls = new Map<string, number[]>();
  private readonly inboxes = new Map<string, { folderId: string; until: number }>();

  constructor(
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(EXTERNAL_MAIL) private readonly runtime: ExternalMailRuntime,
    private readonly store: ExternalAccountsStore,
    private readonly audit: ControlPlaneStore,
  ) {}

  /**
   * Periodic job: seals again, with the current master key, the credentials that were sealed with an older one,
   * so that a rotated key can be retired. A value another request changed meanwhile is left for the next run.
   */
  async resealCredentials(): Promise<{ checked: number; resealed: number; failed: number }> {
    const run = { checked: 0, resealed: 0, failed: 0 };
    const vault = this.runtime.vault;
    if (!vault) return run;
    let after: string | null = null;
    for (;;) {
      const page = await this.store.credentialsAfter(after, 100);
      for (const account of page) {
        run.checked += 1;
        try {
          if (!vault.needsResealing(account.id, account.credentials)) continue;
          const sealed = vault.seal(account.id, vault.open(account.id, account.credentials));
          if (await this.store.resealCredentials(account.id, account.credentials, sealed)) run.resealed += 1;
        } catch {
          run.failed += 1;
        }
      }
      const last = page.at(-1);
      if (page.length < 100 || !last) return run;
      after = last.id;
    }
  }

  capabilities(): ExternalCapabilities {
    const enabled = this.runtime.vault !== null && this.config.EXTERNAL_ACCOUNTS_MAX > 0;
    return {
      enabled,
      maxAccounts: this.config.EXTERNAL_ACCOUNTS_MAX,
      providers: {
        imap: enabled,
        ews: enabled,
        gmail: enabled && this.runtime.oauth.google !== null,
        microsoft: enabled && this.runtime.oauth.microsoft !== null,
      },
    };
  }

  private vault() {
    if (!this.runtime.vault || this.config.EXTERNAL_ACCOUNTS_MAX === 0) {
      throw new DomainProblem(
        503,
        'external-accounts-unavailable',
        'Accounts at other providers are not available',
        'This installation has no key for storing sign-ins of other providers.',
      );
    }
    return this.runtime.vault;
  }

  async list(subject: string): Promise<ExternalAccountView[]> {
    return (await this.store.listOf(subject)).map(view);
  }

  async discover(subject: string, email: string): Promise<{ setups: DiscoveredSetup[] }> {
    const now = this.clock().getTime();
    const recent = (this.discoveryCalls.get(subject) ?? []).filter((at) => now - at < DISCOVERY_WINDOW_MS);
    if (recent.length >= DISCOVERY_LIMIT) {
      // One title per problem type (RFC 9457), the same as the request limiter's; the detail says what to do.
      throw new DomainProblem(
        429,
        'rate-limited',
        'Too Many Requests',
        'Too many lookups. Try again in a minute.',
      );
    }
    this.discoveryCalls.set(subject, [...recent, now]);
    return { setups: await this.runtime.discover(email) };
  }

  private async ensureRoom(subject: string): Promise<void> {
    if ((await this.store.listOf(subject)).length >= this.config.EXTERNAL_ACCOUNTS_MAX) {
      throw new DomainProblem(
        409,
        'external-account-limit',
        'Account limit reached',
        `At most ${this.config.EXTERNAL_ACCOUNTS_MAX} accounts at other providers can be added.`,
      );
    }
  }

  async addWithPassword(subject: string, input: PasswordAccountInput): Promise<ExternalAccountView> {
    const vault = this.vault();
    await this.ensureRoom(subject);
    const email = input.email.toLowerCase();
    if (await this.store.findByAddress(subject, input.kind, email)) {
      throw new DomainProblem(409, 'external-account-exists', 'The account is already added');
    }
    const id = randomUUID();
    const credentials: StoredCredentials = {
      kind: 'password',
      username: input.username,
      password: input.password,
    };
    const settings =
      input.kind === 'imap' ? { imap: input.imap, smtp: input.smtp, email } : { url: input.url, email };
    await this.check({ id, kind: input.kind, settings, credentials });
    await this.store.insert({
      id,
      ownerSubject: subject,
      kind: input.kind,
      email,
      displayName: input.displayName ?? email,
      settings,
      credentials: vault.seal(id, JSON.stringify(credentials)),
    });
    await this.audit.audit({
      actor: subject,
      action: 'external-account.add',
      target: id,
      details: { kind: input.kind },
    });
    return view(await this.owned(subject, id));
  }

  /** Opens the connection once to prove the settings and the login before anything is saved. */
  private async check(account: StoredAccount): Promise<void> {
    const provider = this.runtime.createProvider(account, {
      oauth: this.runtime.oauth,
      persist: () => Promise.resolve(),
      fetch: this.runtime.fetch,
      ...(this.runtime.lookup ? { lookup: this.runtime.lookup } : {}),
    });
    try {
      if (provider.verify) await provider.verify();
      else await provider.folders();
    } finally {
      await provider.close();
    }
  }

  async beginOAuth(
    subject: string,
    providerId: 'google' | 'microsoft',
    loginHint: string | undefined,
  ): Promise<{ authorizationUrl: string }> {
    this.vault();
    const provider = this.runtime.oauth[providerId];
    if (!provider) {
      throw new DomainProblem(
        503,
        'provider-not-configured',
        'This provider is not available',
        'The sign-in application of this provider has not been set up on this installation.',
      );
    }
    await this.ensureRoom(subject);
    const now = this.clock();
    await this.store.purgeOAuthRequests(now);
    const { verifier, challenge } = pkcePair();
    const state = randomBytes(24).toString('base64url');
    const redirectUri = this.redirectUri();
    await this.store.insertOAuthRequest({
      state,
      ownerSubject: subject,
      provider: providerId,
      verifier: this.vault().seal(state, verifier),
      redirectUri,
      expiresAt: new Date(now.getTime() + OAUTH_REQUEST_TTL_MS),
    });
    return {
      authorizationUrl: authorizationUrl(provider, {
        redirectUri,
        state,
        challenge,
        ...(loginHint ? { loginHint } : {}),
      }),
    };
  }

  private redirectUri(): string {
    return (
      this.config.EXTERNAL_OAUTH_REDIRECT_URL ?? `https://${this.config.WEB_HOST}/auth/external/callback`
    );
  }

  async cancelOAuth(subject: string, state: string): Promise<void> {
    const request = await this.store.takeOAuthRequest(state);
    if (request && request.ownerSubject !== subject) {
      await this.store.insertOAuthRequest(request);
    }
  }

  async completeOAuth(subject: string, state: string, code: string): Promise<ExternalAccountView> {
    const vault = this.vault();
    const request = await this.store.takeOAuthRequest(state);
    if (
      !request ||
      request.ownerSubject !== subject ||
      request.expiresAt.getTime() < this.clock().getTime()
    ) {
      throw new DomainProblem(400, 'oauth-request-invalid', 'The sign-in request is invalid or expired');
    }
    const provider = this.runtime.oauth[request.provider];
    if (!provider) {
      throw new DomainProblem(503, 'provider-not-configured', 'This provider is not available');
    }
    let tokens: TokenSet;
    try {
      tokens = await this.runtime.exchangeCode(
        provider,
        { code, redirectUri: request.redirectUri, verifier: vault.open(state, request.verifier) },
        this.runtime.fetch,
        () => this.clock().getTime(),
      );
    } catch (error) {
      if (error instanceof ConnectorError) throw error;
      throw new DomainProblem(422, 'oauth-grant-refused', 'The provider refused the sign-in');
    }
    if (!tokens.refreshToken) {
      throw new DomainProblem(
        422,
        'oauth-no-refresh-token',
        'The provider did not allow lasting access',
        'Remove the earlier consent in the provider settings and add the account again.',
      );
    }
    const kind: ExternalAccountKind = request.provider === 'google' ? 'gmail' : 'microsoft';
    const email = (tokens.email ?? (await this.profileEmail(kind, tokens.accessToken))).toLowerCase();
    const credentials: StoredCredentials = {
      kind: 'oauth',
      provider: request.provider,
      refreshToken: tokens.refreshToken,
      accessToken: tokens.accessToken,
      expiresAt: tokens.expiresAt,
      scope: tokens.scope,
    };
    const existing = await this.store.findByAddress(subject, kind, email);
    if (existing) {
      await this.store.replaceCredentials(existing.id, vault.seal(existing.id, JSON.stringify(credentials)));
      await this.audit.audit({ actor: subject, action: 'external-account.reauthorize', target: existing.id });
      return view(await this.owned(subject, existing.id));
    }
    await this.ensureRoom(subject);
    const id = randomUUID();
    await this.store.insert({
      id,
      ownerSubject: subject,
      kind,
      email,
      displayName: email,
      settings: { email },
      credentials: vault.seal(id, JSON.stringify(credentials)),
    });
    await this.audit.audit({ actor: subject, action: 'external-account.add', target: id, details: { kind } });
    return view(await this.owned(subject, id));
  }

  private async profileEmail(kind: ExternalAccountKind, accessToken: string): Promise<string> {
    const url =
      kind === 'gmail'
        ? 'https://openidconnect.googleapis.com/v1/userinfo'
        : 'https://graph.microsoft.com/v1.0/me?$select=mail,userPrincipalName';
    let payload: unknown;
    try {
      const response = await this.runtime.fetch(url, {
        headers: { authorization: `Bearer ${accessToken}`, accept: 'application/json' },
        signal: AbortSignal.timeout(15_000),
      });
      payload = response.ok ? await response.json() : null;
    } catch {
      payload = null;
    }
    const fields = (payload ?? {}) as Record<string, unknown>;
    const email = [fields['email'], fields['mail'], fields['userPrincipalName']].find(
      (value): value is string => typeof value === 'string' && value.includes('@'),
    );
    if (!email) {
      throw new DomainProblem(
        502,
        'oauth-profile-unavailable',
        'The provider did not tell which address signed in',
      );
    }
    return email;
  }

  async updatePassword(subject: string, id: string, password: string): Promise<ExternalAccountView> {
    const vault = this.vault();
    const row = await this.owned(subject, id);
    const previous = JSON.parse(vault.open(id, row.credentials)) as StoredCredentials;
    if (previous.kind !== 'password') {
      throw new DomainProblem(
        422,
        'external-account-no-password',
        'This account signs in through its provider',
      );
    }
    const credentials: StoredCredentials = { ...previous, password };
    await this.check({ id, kind: row.kind, settings: row.settings, credentials });
    await this.store.replaceCredentials(id, vault.seal(id, JSON.stringify(credentials)));
    await this.audit.audit({ actor: subject, action: 'external-account.password', target: id });
    return view(await this.owned(subject, id));
  }

  async rename(subject: string, id: string, displayName: string): Promise<void> {
    if (!(await this.store.rename(subject, id, displayName))) {
      throw new DomainProblem(404, 'external-account-not-found', 'Account not found');
    }
  }

  async remove(subject: string, id: string): Promise<void> {
    if (!(await this.store.remove(subject, id))) {
      throw new DomainProblem(404, 'external-account-not-found', 'Account not found');
    }
    this.inboxes.delete(id);
    await this.audit.audit({ actor: subject, action: 'external-account.remove', target: id });
  }

  private async owned(subject: string, id: string): Promise<ExternalAccountRow> {
    const row = await this.store.find(subject, id);
    if (!row) throw new DomainProblem(404, 'external-account-not-found', 'Account not found');
    return row;
  }

  /** Runs `work` against a fresh adapter and always closes it; a refused login marks the account for re-authorization. */
  private async use<T>(row: ExternalAccountRow, work: (provider: MailProvider) => Promise<T>): Promise<T> {
    const vault = this.vault();
    if (row.status === 'reauth_required') {
      throw new ConnectorError('auth', 'The account needs to be signed in again.');
    }
    const credentials = JSON.parse(vault.open(row.id, row.credentials)) as StoredCredentials;
    const provider = this.runtime.createProvider(
      { id: row.id, kind: row.kind, settings: row.settings, credentials },
      {
        oauth: this.runtime.oauth,
        persist: (updated) =>
          this.store.replaceCredentials(row.id, vault.seal(row.id, JSON.stringify(updated))),
        fetch: this.runtime.fetch,
        now: () => this.clock().getTime(),
        ...(this.runtime.lookup ? { lookup: this.runtime.lookup } : {}),
      },
    );
    try {
      return await work(provider);
    } catch (error) {
      if (error instanceof ConnectorError && error.code === 'auth')
        await this.store.setStatus(row.id, 'reauth_required');
      throw error;
    } finally {
      await provider.close();
    }
  }

  async folders(subject: string, id: string): Promise<Folder[]> {
    return this.use(await this.owned(subject, id), (provider) => provider.folders());
  }

  async messages(subject: string, id: string, query: MessageQuery): Promise<Page<MessageSummary>> {
    return this.use(await this.owned(subject, id), (provider) => provider.messages(query));
  }

  async message(subject: string, id: string, folderId: string, messageId: string): Promise<MessageDetail> {
    return this.use(await this.owned(subject, id), (provider) => provider.message(folderId, messageId));
  }

  async act(
    subject: string,
    id: string,
    folderId: string,
    ids: readonly string[],
    action: MessageAction,
  ): Promise<void> {
    await this.use(await this.owned(subject, id), (provider) => provider.act(folderId, ids, action));
  }

  async send(subject: string, id: string, message: Omit<OutgoingMessage, 'from'>): Promise<void> {
    const row = await this.owned(subject, id);
    await this.use(row, (provider) =>
      provider.send({
        ...message,
        from:
          row.displayName === row.email ? { email: row.email } : { name: row.displayName, email: row.email },
      }),
    );
    await this.audit.audit({ actor: subject, action: 'external-account.send', target: id });
  }

  private async inboxOf(row: ExternalAccountRow, provider: MailProvider): Promise<string> {
    if (row.kind === 'gmail') return 'INBOX';
    const cached = this.inboxes.get(row.id);
    const now = this.clock().getTime();
    if (cached && cached.until > now) return cached.folderId;
    const inbox = (await provider.folders()).find((folder) => folder.role === 'inbox');
    if (!inbox) throw new ConnectorError('not-found', 'The account has no inbox.');
    this.inboxes.set(row.id, { folderId: inbox.id, until: now + INBOX_CACHE_MS });
    return inbox.id;
  }

  /**
   * The newest messages of the chosen accounts' inboxes. Every account is asked for one page from its
   * own cursor and all of it is returned, sorted by date, so nothing fetched is dropped; the client sorts
   * what it has loaded. A failing account is reported and does not hide the others.
   */
  async unified(
    subject: string,
    query: {
      accounts?: string[] | undefined;
      cursor?: string | undefined;
      limit: number;
      search?: string | undefined;
      unreadOnly: boolean;
    },
  ): Promise<UnifiedPage> {
    const chosen = (await this.store.listOf(subject)).filter(
      (row) => !query.accounts || query.accounts.includes(row.id),
    );
    const cursors = decodeCursor(query.cursor);
    const next: UnifiedCursor = { ...cursors };
    const items: UnifiedItem[] = [];
    const failed: UnifiedPage['failed'] = [];
    const size = Math.min(query.limit, PER_ACCOUNT_PAGE_MAX);
    await Promise.all(
      chosen.map(async (row) => {
        const cursor = cursors[row.id];
        if (cursor === null) return;
        try {
          const page = await this.use(row, async (provider) =>
            provider.messages({
              folderId: await this.inboxOf(row, provider),
              limit: size,
              unreadOnly: query.unreadOnly,
              ...(cursor ? { cursor } : {}),
              ...(query.search ? { search: query.search } : {}),
            }),
          );
          items.push(...page.items.map((item) => ({ ...item, accountId: row.id })));
          next[row.id] = page.next;
        } catch (error) {
          const reason =
            error instanceof ConnectorError
              ? error.code === 'auth'
                ? 'auth'
                : error.code === 'unreachable'
                  ? 'unreachable'
                  : 'other'
              : 'other';
          failed.push({ accountId: row.id, reason });
        }
      }),
    );
    items.sort((a, b) => b.receivedAt.localeCompare(a.receivedAt));
    const more = chosen.some((row) => next[row.id] !== null);
    return { items, next: more ? encodeCursor(next) : null, failed };
  }

  async unifiedAct(
    subject: string,
    items: readonly { accountId: string; folderId: string; id: string }[],
    action: MessageAction,
  ): Promise<void> {
    const groups = new Map<string, Map<string, string[]>>();
    for (const item of items) {
      const folders = groups.get(item.accountId) ?? new Map<string, string[]>();
      folders.set(item.folderId, [...(folders.get(item.folderId) ?? []), item.id]);
      groups.set(item.accountId, folders);
    }
    for (const [accountId, folders] of groups) {
      const row = await this.owned(subject, accountId);
      await this.use(row, async (provider) => {
        for (const [folderId, ids] of folders) await provider.act(folderId, ids, action);
      });
    }
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
