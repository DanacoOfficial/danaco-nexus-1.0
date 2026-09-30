import { sql } from 'drizzle-orm';
import {
  bigint,
  customType,
  date,
  index,
  integer,
  pgSchema,
  primaryKey,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';

const bytea = customType<{ data: Buffer; driverData: Buffer }>({ dataType: () => 'bytea' });
const createdAt = timestamp('created_at', { withTimezone: true }).notNull().defaultNow();

export const assistant = pgSchema('assistant');

export const messageRole = assistant.enum('message_role', ['user', 'assistant', 'system']);
export const providerName = assistant.enum('provider', [
  'openai',
  'anthropic',
  'gemini',
  'ollama',
  'openrouter',
]);

export const conversations = assistant.table(
  'conversations',
  {
    id: uuid('id')
      .primaryKey()
      .default(sql`uuidv7()`),
    accountId: uuid('account_id').notNull(),
    title: text('title').notNull(),
    createdAt,
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    /** Deleted conversations disappear at once and are purged by the maintenance job. */
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (table) => [
    index('conversations_account_updated_idx')
      .on(table.accountId, table.updatedAt.desc(), table.id.desc())
      .where(sql`${table.deletedAt} IS NULL`),
  ],
);

export const messages = assistant.table(
  'messages',
  {
    id: uuid('id')
      .primaryKey()
      .default(sql`uuidv7()`),
    conversationId: uuid('conversation_id')
      .notNull()
      .references(() => conversations.id, { onDelete: 'cascade' }),
    role: messageRole('role').notNull(),
    content: text('content').notNull(),
    provider: providerName('provider'),
    model: text('model'),
    inputTokens: integer('input_tokens'),
    outputTokens: integer('output_tokens'),
    /** stop | length | content_filter | other | error | aborted */
    finishReason: text('finish_reason'),
    createdAt,
  },
  (table) => [index('messages_conversation_idx').on(table.conversationId, table.id)],
);

/** Users' own provider keys, sealed with the key-encryption key; only the last four are shown. */
export const providerKeys = assistant.table(
  'provider_keys',
  {
    id: uuid('id')
      .primaryKey()
      .default(sql`uuidv7()`),
    accountId: uuid('account_id').notNull(),
    provider: providerName('provider').notNull(),
    secret: bytea('secret').notNull(),
    label: text('label').notNull(),
    lastFour: text('last_four').notNull(),
    createdAt,
  },
  (table) => [index('provider_keys_account_idx').on(table.accountId)],
);

/** Monthly consumption of Nexus-hosted models; requests on users' own keys are counted separately. */
export const usageCounters = assistant.table(
  'usage_counters',
  {
    accountId: uuid('account_id').notNull(),
    period: date('period', { mode: 'string' }).notNull(),
    tokens: bigint('tokens', { mode: 'number' }).notNull().default(0),
    requests: integer('requests').notNull().default(0),
    ownKeyTokens: bigint('own_key_tokens', { mode: 'number' }).notNull().default(0),
  },
  (table) => [primaryKey({ columns: [table.accountId, table.period] })],
);
