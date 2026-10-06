import {
  createAdapter,
  openRouterAdapter,
  type Adapter,
  type Provider,
  ProviderError,
} from '@nexus/assistant-adapters';
import { Inject, Injectable } from '@nestjs/common';
import { DomainError, type Keyring, NotFoundError } from '@nexus/service-kit';
import { and, asc, eq } from 'drizzle-orm';
import { ASSISTANT_CONFIG, type AssistantConfig } from '../config.js';
import { DATABASE, type Database } from '../database/db.js';
import { providerKeys } from '../database/schema.js';
import { FETCH } from '../gateway/fetch.js';

export const KEYRING = Symbol('KEYRING');
/** Ollama runs without keys; users reach their own Ollama from the browser (local mode). */
export const KEYED_PROVIDERS = ['openai', 'anthropic', 'gemini', 'openrouter'] as const;
export type KeyedProvider = (typeof KEYED_PROVIDERS)[number];
export const MAX_KEYS_PER_ACCOUNT = 20;

export interface ProviderKeyView {
  id: string;
  provider: Provider;
  label: string;
  lastFour: string;
  createdAt: string;
}

const view = (row: typeof providerKeys.$inferSelect): ProviderKeyView => ({
  id: row.id,
  provider: row.provider,
  label: row.label,
  lastFour: row.lastFour,
  createdAt: row.createdAt.toISOString(),
});

/** Users' own provider keys (PRD AI-02), sealed with the key-encryption key. */
@Injectable()
export class ProviderKeysService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    @Inject(KEYRING) private readonly keyring: Keyring,
    @Inject(ASSISTANT_CONFIG) private readonly config: AssistantConfig,
    @Inject(FETCH) private readonly fetchImpl: typeof fetch,
  ) {}

  private aad(accountId: string, provider: Provider): string {
    return `assistant_provider_keys:${accountId}:${provider}`;
  }

  adapterFor(provider: Provider, apiKey: string): Adapter {
    return provider === 'openrouter'
      ? openRouterAdapter({ apiKey, fetch: this.fetchImpl, appUrl: this.config.PORTAL_ORIGIN })
      : createAdapter(provider, { apiKey, fetch: this.fetchImpl });
  }

  async list(accountId: string): Promise<ProviderKeyView[]> {
    const rows = await this.db
      .select()
      .from(providerKeys)
      .where(eq(providerKeys.accountId, accountId))
      .orderBy(asc(providerKeys.createdAt));
    return rows.map(view);
  }

  /** The key is checked against the provider before it is stored, so typos surface at once. */
  async add(
    accountId: string,
    input: { provider: KeyedProvider; secret: string; label?: string },
  ): Promise<ProviderKeyView> {
    const existing = await this.list(accountId);
    if (existing.length >= MAX_KEYS_PER_ACCOUNT) {
      throw new DomainError('key_limit_reached', 409, 'Too many provider keys');
    }
    try {
      await this.adapterFor(input.provider, input.secret).listModels(AbortSignal.timeout(15_000));
    } catch (error) {
      if (error instanceof ProviderError && error.kind === 'unauthorized') {
        throw new DomainError('provider_key_invalid', 422, 'The provider rejected this key');
      }
      throw new DomainError(
        'provider_unavailable',
        502,
        'The provider could not be reached',
        'The key was not saved; try again later',
      );
    }
    const [row] = await this.db
      .insert(providerKeys)
      .values({
        accountId,
        provider: input.provider,
        secret: this.keyring.encrypt(
          Buffer.from(input.secret, 'utf8'),
          this.aad(accountId, input.provider),
        ),
        label: input.label?.trim() || input.provider,
        lastFour: input.secret.slice(-4),
      })
      .returning();
    return view(row!);
  }

  async remove(accountId: string, id: string): Promise<void> {
    const removed = await this.db
      .delete(providerKeys)
      .where(and(eq(providerKeys.id, id), eq(providerKeys.accountId, accountId)))
      .returning({ id: providerKeys.id });
    if (!removed.length) throw new NotFoundError('Provider key');
  }

  /** Decrypted key for one request; never logged or returned. */
  async open(accountId: string, id: string): Promise<{ provider: Provider; secret: string }> {
    const [row] = await this.db
      .select()
      .from(providerKeys)
      .where(and(eq(providerKeys.id, id), eq(providerKeys.accountId, accountId)));
    if (!row) throw new NotFoundError('Provider key');
    const secret = this.keyring.decrypt(row.secret, this.aad(accountId, row.provider));
    return { provider: row.provider, secret: secret.toString('utf8') };
  }

  async forget(accountId: string): Promise<void> {
    await this.db.delete(providerKeys).where(eq(providerKeys.accountId, accountId));
  }
}
