import { Controller, Delete, Get, HttpCode, Inject, Param, ParseUUIDPipe } from '@nestjs/common';
import { ApiBearerAuth, ApiExcludeController, ApiTags } from '@nestjs/swagger';
import {
  ApiZodResponse,
  CurrentPrincipal,
  ForbiddenError,
  RequireScopes,
  type Principal,
} from '@nexus/service-kit';
import { asc, eq, inArray } from 'drizzle-orm';
import { z } from 'zod';
import { ConversationsService } from './conversations/conversations.service.js';
import { DATABASE, type Database } from './database/db.js';
import { conversations, messages, usageCounters } from './database/schema.js';
import { ProviderKeysService } from './keys/provider-keys.service.js';
import { UsageService } from './usage/usage.service.js';

/** Calls from Nexus Account with service tokens (svc=account, aud=assistant). */
@ApiExcludeController()
@RequireScopes('internal')
@Controller('v1/internal')
export class InternalController {
  constructor(
    private readonly conversations: ConversationsService,
    private readonly keys: ProviderKeysService,
    private readonly usage: UsageService,
  ) {}

  /** Erases everything of a deleted account (Nexus Account purge job, RODO art. 17). */
  @Delete('accounts/:id')
  @HttpCode(204)
  async deleteAccount(
    @CurrentPrincipal() principal: Principal,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    if (principal.service !== 'account') {
      throw new ForbiddenError(
        'service_token_required',
        'Only Nexus Account may call this endpoint',
      );
    }
    if (principal.accountId !== id) throw new ForbiddenError('account_mismatch');
    await this.conversations.forget(id);
    await this.keys.forget(id);
    await this.usage.forget(id);
  }
}

const exportSchema = z.object({
  format: z.literal('nexus-assistant-export/1'),
  conversations: z.array(
    z.object({
      id: z.uuid(),
      title: z.string(),
      createdAt: z.iso.datetime(),
      deleted: z.boolean(),
      messages: z.array(
        z.object({
          role: z.string(),
          content: z.string(),
          model: z.string().nullable(),
          createdAt: z.iso.datetime(),
        }),
      ),
    }),
  ),
  providerKeys: z.array(
    z.object({ provider: z.string(), label: z.string(), lastFour: z.string() }),
  ),
  usage: z.array(
    z.object({ period: z.iso.date(), tokens: z.number().int(), requests: z.number().int() }),
  ),
});

/** Account data export (RODO art. 15 and 20); Nexus Account links here. */
@ApiTags('assistant')
@ApiBearerAuth('bearer')
@RequireScopes('nexus.assistant')
@Controller('v1/me/export')
export class AssistantExportController {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly keys: ProviderKeysService,
  ) {}

  @Get()
  @ApiZodResponse(200, exportSchema, 'Conversations, provider keys (without secrets) and usage')
  async export(@CurrentPrincipal() principal: Principal) {
    const id = principal.accountId;
    const rows = await this.db
      .select()
      .from(conversations)
      .where(eq(conversations.accountId, id))
      .orderBy(asc(conversations.createdAt));
    const allMessages = rows.length
      ? await this.db
          .select()
          .from(messages)
          .where(
            inArray(
              messages.conversationId,
              rows.map((row) => row.id),
            ),
          )
          .orderBy(asc(messages.id))
      : [];
    const usageRows = await this.db
      .select()
      .from(usageCounters)
      .where(eq(usageCounters.accountId, id))
      .orderBy(asc(usageCounters.period));
    return {
      format: 'nexus-assistant-export/1' as const,
      conversations: rows.map((row) => ({
        id: row.id,
        title: row.title,
        createdAt: row.createdAt.toISOString(),
        deleted: row.deletedAt !== null,
        messages: allMessages
          .filter((message) => message.conversationId === row.id)
          .map((message) => ({
            role: message.role,
            content: message.content,
            model: message.model,
            createdAt: message.createdAt.toISOString(),
          })),
      })),
      providerKeys: (await this.keys.list(id)).map(({ provider, label, lastFour }) => ({
        provider,
        label,
        lastFour,
      })),
      usage: usageRows.map((row) => ({
        period: row.period,
        tokens: row.tokens + row.ownKeyTokens,
        requests: row.requests,
      })),
    };
  }
}
