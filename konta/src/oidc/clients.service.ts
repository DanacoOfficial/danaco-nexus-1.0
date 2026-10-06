import { readFileSync } from 'node:fs';
import { Inject, Injectable } from '@nestjs/common';
import type { Kysely } from 'kysely';
import type { Adapter, AdapterPayload, ClientMetadata } from 'oidc-provider';
import { z } from 'zod';
import { DATABASE } from '../database/database.js';
import type { Database } from '../database/schema.js';

const RedirectUri = z.string().refine((value) => {
  const url = URL.parse(value);
  // Loopback (desktop) and private-use schemes (mobile) are allowed for native apps (RFC 8252).
  return (
    url !== null &&
    (url.protocol === 'https:' ||
      url.hostname === '127.0.0.1' ||
      url.hostname === 'localhost' ||
      /^[a-z][a-z0-9.+-]*\.[a-z0-9.+-]+:$/.test(url.protocol))
  );
}, 'redirect URI must be https, loopback or a reverse-DNS private scheme');

export const ClientDefinitionSchema = z.object({
  client_id: z.string().regex(/^[a-z0-9][a-z0-9._-]{2,63}$/),
  client_name: z.string().min(1).max(100),
  redirect_uris: z.array(RedirectUri).default([]),
  post_logout_redirect_uris: z.array(RedirectUri).default([]),
  grant_types: z.array(z.enum(['authorization_code', 'refresh_token', 'client_credentials'])).min(1),
  token_endpoint_auth_method: z.enum(['none', 'client_secret_basic', 'private_key_jwt']),
  /** Name of the environment variable holding the secret of a confidential client. */
  client_secret_env: z
    .string()
    .regex(/^[A-Z][A-Z0-9_]*$/)
    .optional(),
  /** Resource scopes the client may obtain; omitted means every scope of the resource servers. */
  resource_scopes: z.array(z.string().regex(/^[a-z][a-z:._-]*$/)).optional(),
  first_party: z.boolean().default(true),
});
export type ClientDefinition = z.output<typeof ClientDefinitionSchema>;

export function loadClientDefinitions(path: string, environment: NodeJS.ProcessEnv): ClientMetadata[] {
  const definitions = z
    .array(ClientDefinitionSchema)
    .parse(JSON.parse(readFileSync(path, 'utf8')) as unknown);
  return definitions.map((definition) => toMetadata(definition, environment));
}

export function toMetadata(definition: ClientDefinition, environment: NodeJS.ProcessEnv): ClientMetadata {
  const {
    client_secret_env: secretVariable,
    first_party: firstParty,
    resource_scopes: resourceScopes,
    ...metadata
  } = definition;
  const result: ClientMetadata & {
    'urn:nexus:first_party': boolean;
    'urn:nexus:resource_scopes'?: string[];
  } = {
    ...metadata,
    response_types: metadata.grant_types.includes('authorization_code') ? ['code'] : [],
    'urn:nexus:first_party': firstParty,
    ...(resourceScopes ? { 'urn:nexus:resource_scopes': resourceScopes } : {}),
  };
  if (definition.token_endpoint_auth_method === 'client_secret_basic') {
    const secret = secretVariable ? environment[secretVariable] : undefined;
    if (!secret || secret.length < 32)
      throw new Error(
        `Client ${definition.client_id}: ${secretVariable ?? 'client_secret_env'} must hold a secret of 32+ characters`,
      );
    result.client_secret = secret;
  }
  return result;
}

/** Registered clients live in `oidc_clients`; the provider reads them through this adapter. */
export class ClientAdapter implements Adapter {
  constructor(private readonly db: Kysely<Database>) {}

  async find(id: string): Promise<AdapterPayload | undefined> {
    const row = await this.db
      .selectFrom('oidc_clients')
      .select('metadata')
      .where('client_id', '=', id)
      .executeTakeFirst();
    return row?.metadata;
  }

  async upsert(id: string, payload: AdapterPayload): Promise<void> {
    await this.db
      .insertInto('oidc_clients')
      .values({ client_id: id, metadata: JSON.stringify(payload) })
      .onConflict((conflict) =>
        conflict.column('client_id').doUpdateSet({ metadata: JSON.stringify(payload) }),
      )
      .execute();
  }

  async destroy(id: string): Promise<void> {
    await this.db.deleteFrom('oidc_clients').where('client_id', '=', id).execute();
  }

  findByUid(): Promise<undefined> {
    return Promise.resolve(undefined);
  }

  findByUserCode(): Promise<undefined> {
    return Promise.resolve(undefined);
  }

  consume(): Promise<undefined> {
    return Promise.resolve(undefined);
  }

  revokeByGrantId(): Promise<undefined> {
    return Promise.resolve(undefined);
  }
}

@Injectable()
export class ClientsService {
  constructor(@Inject(DATABASE) private readonly db: Kysely<Database>) {}

  /** Installs the configured clients; clients removed from the file are removed from the database. */
  async synchronize(clients: readonly ClientMetadata[]): Promise<void> {
    await this.db.transaction().execute(async (trx) => {
      const ids = clients.map((client) => client.client_id);
      if (ids.length > 0) {
        await trx
          .deleteFrom('oidc_clients')
          .where('first_party', '=', true)
          .where('client_id', 'not in', ids)
          .execute();
      } else {
        await trx.deleteFrom('oidc_clients').where('first_party', '=', true).execute();
      }
      for (const client of clients) {
        const firstParty =
          (client as { 'urn:nexus:first_party'?: boolean })['urn:nexus:first_party'] !== false;
        await trx
          .insertInto('oidc_clients')
          .values({ client_id: client.client_id, metadata: JSON.stringify(client), first_party: firstParty })
          .onConflict((conflict) =>
            conflict
              .column('client_id')
              .doUpdateSet({ metadata: JSON.stringify(client), first_party: firstParty }),
          )
          .execute();
      }
    });
  }

  async isFirstParty(clientId: string): Promise<boolean> {
    const row = await this.db
      .selectFrom('oidc_clients')
      .select('first_party')
      .where('client_id', '=', clientId)
      .executeTakeFirst();
    return row?.first_party ?? false;
  }
}
