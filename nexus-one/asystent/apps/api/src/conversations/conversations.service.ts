import type { ChatMessage } from '@nexus/assistant-adapters';
import { Inject, Injectable } from '@nestjs/common';
import { NotFoundError } from '@nexus/service-kit';
import { and, asc, desc, eq, isNull, lt, or, sql } from 'drizzle-orm';
import { DATABASE, type Database } from '../database/db.js';
import { conversations, messages } from '../database/schema.js';
import type { AnswerOutcome } from '../gateway/gateway.service.js';

/** History sent to the model: the newest messages within this many characters (~12k tokens). */
export const HISTORY_CHAR_BUDGET = 48_000;
export const TITLE_LENGTH = 80;

export interface ConversationView {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
}

export interface MessageView {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  provider: string | null;
  model: string | null;
  inputTokens: number | null;
  outputTokens: number | null;
  finishReason: string | null;
  createdAt: string;
}

const conversationView = (row: typeof conversations.$inferSelect): ConversationView => ({
  id: row.id,
  title: row.title,
  createdAt: row.createdAt.toISOString(),
  updatedAt: row.updatedAt.toISOString(),
});

const messageView = (row: typeof messages.$inferSelect): MessageView => ({
  id: row.id,
  role: row.role,
  content: row.content,
  provider: row.provider,
  model: row.model,
  inputTokens: row.inputTokens,
  outputTokens: row.outputTokens,
  finishReason: row.finishReason,
  createdAt: row.createdAt.toISOString(),
});

/** Cursor of the conversation list: last seen `updatedAt` and id. */
function encodeCursor(row: ConversationView): string {
  return Buffer.from(`${row.updatedAt}|${row.id}`).toString('base64url');
}

function decodeCursor(cursor: string): { updatedAt: Date; id: string } | undefined {
  const [updatedAt, id] = Buffer.from(cursor, 'base64url').toString().split('|');
  const date = new Date(updatedAt ?? '');
  return id && !Number.isNaN(date.getTime()) ? { updatedAt: date, id } : undefined;
}

/**
 * History for the model from messages newest first: as many as fit the character budget, in
 * chronological order. The newest message always goes in, cut to the budget if needed; empty
 * (failed) answers are left out.
 */
export function fitHistory(newestFirst: ChatMessage[]): ChatMessage[] {
  const history: ChatMessage[] = [];
  let budget = HISTORY_CHAR_BUDGET;
  for (const row of newestFirst) {
    if (row.content.length > budget && history.length) break;
    budget -= row.content.length;
    if (row.content)
      history.unshift({ role: row.role, content: row.content.slice(-HISTORY_CHAR_BUDGET) });
  }
  return history;
}

export function titleFrom(text: string): string {
  const line = text.replace(/\s+/g, ' ').trim();
  return line.length > TITLE_LENGTH ? `${line.slice(0, TITLE_LENGTH - 1)}…` : line || 'New chat';
}

/** Conversation history kept per account (PRD AI-03). */
@Injectable()
export class ConversationsService {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  private async owned(accountId: string, id: string) {
    const [row] = await this.db
      .select()
      .from(conversations)
      .where(
        and(
          eq(conversations.id, id),
          eq(conversations.accountId, accountId),
          isNull(conversations.deletedAt),
        ),
      );
    if (!row) throw new NotFoundError('Conversation');
    return row;
  }

  async list(
    accountId: string,
    limit: number,
    cursor?: string,
  ): Promise<{ items: ConversationView[]; nextCursor: string | null }> {
    const after = cursor ? decodeCursor(cursor) : undefined;
    // PostgreSQL keeps microseconds, the cursor (a JS date) only milliseconds: order and compare
    // at millisecond precision so rows sharing the cursor's millisecond are not skipped.
    const updatedAt = sql<Date>`date_trunc('milliseconds', ${conversations.updatedAt})`;
    const rows = await this.db
      .select()
      .from(conversations)
      .where(
        and(
          eq(conversations.accountId, accountId),
          isNull(conversations.deletedAt),
          after
            ? or(
                sql`${updatedAt} < ${after.updatedAt.toISOString()}::timestamptz`,
                and(
                  sql`${updatedAt} = ${after.updatedAt.toISOString()}::timestamptz`,
                  lt(conversations.id, after.id),
                ),
              )
            : undefined,
        ),
      )
      .orderBy(desc(updatedAt), desc(conversations.id))
      .limit(limit + 1);
    const items = rows.slice(0, limit).map(conversationView);
    return { items, nextCursor: rows.length > limit ? encodeCursor(items.at(-1)!) : null };
  }

  async create(accountId: string, title?: string): Promise<ConversationView> {
    const [row] = await this.db
      .insert(conversations)
      .values({ accountId, title: titleFrom(title ?? '') })
      .returning();
    return conversationView(row!);
  }

  async get(
    accountId: string,
    id: string,
  ): Promise<ConversationView & { messages: MessageView[] }> {
    const conversation = await this.owned(accountId, id);
    const rows = await this.db
      .select()
      .from(messages)
      .where(eq(messages.conversationId, id))
      .orderBy(asc(messages.id));
    return { ...conversationView(conversation), messages: rows.map(messageView) };
  }

  async rename(accountId: string, id: string, title: string): Promise<ConversationView> {
    await this.owned(accountId, id);
    const [row] = await this.db
      .update(conversations)
      .set({ title: titleFrom(title), updatedAt: new Date() })
      .where(eq(conversations.id, id))
      .returning();
    return conversationView(row!);
  }

  async remove(accountId: string, id: string): Promise<void> {
    await this.owned(accountId, id);
    await this.db
      .update(conversations)
      .set({ deletedAt: new Date() })
      .where(eq(conversations.id, id));
  }

  /**
   * Stores the user's message (creating the conversation on first use) and returns the history
   * for the model, newest messages first within the character budget, in chronological order.
   */
  async appendUserMessage(
    accountId: string,
    conversationId: string | undefined,
    content: string,
  ): Promise<{ conversationId: string; history: ChatMessage[] }> {
    const conversation = conversationId
      ? await this.owned(accountId, conversationId)
      : (
          await this.db
            .insert(conversations)
            .values({ accountId, title: titleFrom(content) })
            .returning()
        )[0]!;
    await this.db
      .insert(messages)
      .values({ conversationId: conversation.id, role: 'user', content });
    const rows = await this.db
      .select({ role: messages.role, content: messages.content })
      .from(messages)
      .where(eq(messages.conversationId, conversation.id))
      .orderBy(desc(messages.id))
      .limit(200);
    return { conversationId: conversation.id, history: fitHistory(rows) };
  }

  async appendAnswer(conversationId: string, outcome: AnswerOutcome): Promise<string> {
    const [row] = await this.db
      .insert(messages)
      .values({
        conversationId,
        role: 'assistant',
        content: outcome.text,
        provider: outcome.provider,
        model: outcome.model,
        inputTokens: outcome.usage.inputTokens,
        outputTokens: outcome.usage.outputTokens,
        finishReason: outcome.finishReason,
      })
      .returning({ id: messages.id });
    await this.db
      .update(conversations)
      .set({ updatedAt: new Date() })
      .where(eq(conversations.id, conversationId));
    return row!.id;
  }

  /** Purges conversations deleted longer ago than the retention period. */
  async purgeDeleted(before: Date): Promise<number> {
    const removed = await this.db
      .delete(conversations)
      .where(lt(conversations.deletedAt, before))
      .returning({ id: conversations.id });
    return removed.length;
  }

  async forget(accountId: string): Promise<void> {
    await this.db.delete(conversations).where(eq(conversations.accountId, accountId));
  }
}
