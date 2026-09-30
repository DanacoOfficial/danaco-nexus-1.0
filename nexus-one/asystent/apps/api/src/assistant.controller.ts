import {
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiResponse, ApiTags } from '@nestjs/swagger';
import {
  ApiProblems,
  ApiZodBody,
  ApiZodQuery,
  ApiZodResponse,
  CurrentPrincipal,
  DomainError,
  RequireScopes,
  toJsonSchema,
  ZodBody,
  ZodQuery,
  type Principal,
} from '@nexus/service-kit';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { ConversationsService } from './conversations/conversations.service.js';
import {
  DOCUMENT_TYPES,
  type DocumentMediaType,
  extractDocument,
  MAX_DOCUMENT_BYTES,
} from './documents/extract.js';
import { CatalogService } from './gateway/catalog.service.js';
import { GatewayService } from './gateway/gateway.service.js';
import { eventStreamSchema } from './gateway/sse.js';
import { KEYED_PROVIDERS, ProviderKeysService } from './keys/provider-keys.service.js';
import { CONTENT_CHAR_LIMIT, type Task, taskMessages, TASKS } from './tasks/prompts.js';
import { UsageService } from './usage/usage.service.js';

const providerEnum = z.enum(['openai', 'anthropic', 'gemini', 'ollama', 'openrouter']);
const modelIdSchema = z.string().min(3).max(300);
const languageSchema = z.string().regex(/^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$/);

const modelSchema = z.object({
  id: z.string(),
  provider: providerEnum,
  model: z.string(),
  label: z.string(),
  source: z.enum(['nexus', 'own_key']),
  keyId: z.uuid().optional(),
  contextTokens: z.number().int().optional(),
});

const chatInputSchema = z.object({
  /** Existing conversation; a new one is created when absent. */
  conversationId: z.uuid().optional(),
  message: z.string().min(1).max(CONTENT_CHAR_LIMIT),
  model: modelIdSchema.optional(),
  temperature: z.number().min(0).max(2).optional(),
});

const taskInputSchema = z.object({
  content: z
    .string()
    .min(1)
    .max(CONTENT_CHAR_LIMIT * 2),
  language: languageSchema.optional(),
  title: z.string().max(500).optional(),
  model: modelIdSchema.optional(),
});

const documentQuerySchema = z.object({
  instruction: z.string().max(2000).optional(),
  language: languageSchema.optional(),
  model: modelIdSchema.optional(),
  filename: z.string().max(255).optional(),
});

const conversationSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});

const messageSchema = z.object({
  id: z.uuid(),
  role: z.enum(['user', 'assistant', 'system']),
  content: z.string(),
  provider: providerEnum.nullable(),
  model: z.string().nullable(),
  inputTokens: z.number().int().nullable(),
  outputTokens: z.number().int().nullable(),
  finishReason: z.string().nullable(),
  createdAt: z.iso.datetime(),
});

const listQuerySchema = z.object({
  cursor: z.string().max(200).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(30),
});

const titleSchema = z.object({ title: z.string().min(1).max(200) });

const providerKeyInputSchema = z.object({
  provider: z.enum(KEYED_PROVIDERS),
  secret: z.string().min(8).max(500),
  label: z.string().max(100).optional(),
});

const providerKeySchema = z.object({
  id: z.uuid(),
  provider: providerEnum,
  label: z.string(),
  lastFour: z.string(),
  createdAt: z.iso.datetime(),
});

const usageSchema = z.object({
  period: z.iso.date(),
  tokens: z.number().int(),
  requests: z.number().int(),
  ownKeyTokens: z.number().int(),
  monthlyTokenLimit: z.number().int(),
  requestsPerMinute: z.number().int(),
});

/** Streamed answers are `text/event-stream` with the events of `StreamEvent`. */
const ApiEventStream = () =>
  ApiResponse({
    status: 200,
    description:
      'Server-sent events: `meta`, then `delta`s, then `done` or `error` (docs/streaming.md)',
    content: { 'text/event-stream': { schema: toJsonSchema(eventStreamSchema) as never } },
  });

@ApiTags('assistant')
@ApiBearerAuth('bearer')
@RequireScopes('nexus.assistant')
@Controller('v1/assistant')
export class AssistantController {
  constructor(
    private readonly gateway: GatewayService,
    private readonly catalog: CatalogService,
    private readonly conversations: ConversationsService,
    private readonly keys: ProviderKeysService,
    private readonly usage: UsageService,
  ) {}

  @Get('models')
  @ApiZodResponse(
    200,
    z.object({ items: z.array(modelSchema), unavailableKeys: z.array(z.uuid()) }),
    'Hosted models in fallback order and models of the user’s own keys',
  )
  models(@CurrentPrincipal() principal: Principal) {
    return this.catalog.list(principal.accountId);
  }

  @Post('chat')
  @ApiZodBody(chatInputSchema)
  @ApiEventStream()
  @ApiProblems(404, 422, 429)
  async chat(
    @CurrentPrincipal() principal: Principal,
    @ZodBody(chatInputSchema) body: z.infer<typeof chatInputSchema>,
    @Res() reply: FastifyReply,
  ) {
    const { conversationId, history } = await this.conversations.appendUserMessage(
      principal.accountId,
      body.conversationId,
      body.message,
    );
    await this.gateway.answer(
      principal,
      reply,
      { modelId: body.model, messages: history, temperature: body.temperature },
      {
        meta: { conversationId },
        onFinish: (outcome) => this.conversations.appendAnswer(conversationId, outcome),
      },
    );
  }

  @Post('tasks/:task')
  @ApiZodBody(taskInputSchema)
  @ApiEventStream()
  @ApiProblems(404, 422, 429)
  async task(
    @CurrentPrincipal() principal: Principal,
    @Param('task') task: string,
    @ZodBody(taskInputSchema) body: z.infer<typeof taskInputSchema>,
    @Res() reply: FastifyReply,
  ) {
    if (!TASKS.includes(task as Task)) throw new DomainError('not_found', 404, 'Unknown task');
    if (task === 'translate' && !body.language) {
      throw new DomainError('validation_failed', 422, 'Request validation failed', undefined, {
        errors: [{ pointer: '/language', detail: 'Required for translations' }],
      });
    }
    // Page content is processed and forgotten: tasks are not stored in the history (PRD AI-05).
    await this.gateway.answer(principal, reply, {
      modelId: body.model,
      messages: taskMessages(task as Task, body),
    });
  }

  @Post('documents')
  @ApiZodQuery(documentQuerySchema)
  @ApiConsumes(...Object.keys(DOCUMENT_TYPES))
  @ApiBody({
    description: `Document bytes, at most ${MAX_DOCUMENT_BYTES} bytes`,
    schema: { type: 'string', format: 'binary' },
  })
  @ApiEventStream()
  @ApiProblems(413, 415, 422, 429)
  async document(
    @CurrentPrincipal() principal: Principal,
    @ZodQuery(documentQuerySchema) query: z.infer<typeof documentQuerySchema>,
    @Req() request: FastifyRequest,
    @Res() reply: FastifyReply,
  ) {
    const mediaType = String(request.headers['content-type'] ?? '')
      .split(';')[0]!
      .trim()
      .toLowerCase();
    if (!(mediaType in DOCUMENT_TYPES)) {
      throw new DomainError(
        'unsupported_media_type',
        415,
        'Unsupported document type',
        'Send PDF, DOCX, plain text or Markdown',
      );
    }
    const body = request.body;
    if (!Buffer.isBuffer(body) || body.length === 0) {
      throw new DomainError('document_empty', 422, 'The document is empty');
    }
    const document = await extractDocument(mediaType as DocumentMediaType, body);
    if (!document.text.trim()) {
      throw new DomainError(
        'document_empty',
        422,
        'The document contains no text',
        'Scanned documents need text recognition first',
      );
    }
    await this.gateway.answer(principal, reply, {
      modelId: query.model,
      messages: taskMessages(query.instruction ? 'explain' : 'summarize', {
        content: document.text,
        language: query.language,
        title: query.filename,
        instruction: query.instruction,
      }),
    });
  }

  @Get('conversations')
  @ApiZodQuery(listQuerySchema)
  @ApiZodResponse(
    200,
    z.object({ items: z.array(conversationSchema), nextCursor: z.string().nullable() }),
    'Conversations, most recently active first',
  )
  listConversations(
    @CurrentPrincipal() principal: Principal,
    @ZodQuery(listQuerySchema) query: z.infer<typeof listQuerySchema>,
  ) {
    return this.conversations.list(principal.accountId, query.limit, query.cursor);
  }

  @Post('conversations')
  @ApiZodBody(titleSchema.partial())
  @ApiZodResponse(201, conversationSchema, 'Empty conversation')
  createConversation(
    @CurrentPrincipal() principal: Principal,
    @ZodBody(titleSchema.partial()) body: Partial<z.infer<typeof titleSchema>>,
  ) {
    return this.conversations.create(principal.accountId, body.title);
  }

  @Get('conversations/:id')
  @ApiZodResponse(
    200,
    conversationSchema.extend({ messages: z.array(messageSchema) }),
    'Conversation with its messages',
  )
  @ApiProblems(404)
  conversation(
    @CurrentPrincipal() principal: Principal,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.conversations.get(principal.accountId, id);
  }

  @Patch('conversations/:id')
  @ApiZodBody(titleSchema)
  @ApiZodResponse(200, conversationSchema, 'Renamed conversation')
  @ApiProblems(404, 422)
  rename(
    @CurrentPrincipal() principal: Principal,
    @Param('id', new ParseUUIDPipe()) id: string,
    @ZodBody(titleSchema) body: z.infer<typeof titleSchema>,
  ) {
    return this.conversations.rename(principal.accountId, id, body.title);
  }

  @Delete('conversations/:id')
  @HttpCode(204)
  @ApiResponse({ status: 204, description: 'Deleted' })
  @ApiProblems(404)
  async deleteConversation(
    @CurrentPrincipal() principal: Principal,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    await this.conversations.remove(principal.accountId, id);
  }

  @Get('provider-keys')
  @ApiZodResponse(200, z.object({ items: z.array(providerKeySchema) }), 'The user’s own keys')
  async providerKeys(@CurrentPrincipal() principal: Principal) {
    return { items: await this.keys.list(principal.accountId) };
  }

  @Post('provider-keys')
  @ApiZodBody(providerKeyInputSchema)
  @ApiZodResponse(201, providerKeySchema, 'Key verified with the provider and stored encrypted')
  @ApiProblems(409, 422, 502)
  addProviderKey(
    @CurrentPrincipal() principal: Principal,
    @ZodBody(providerKeyInputSchema) body: z.infer<typeof providerKeyInputSchema>,
  ) {
    return this.keys.add(principal.accountId, body);
  }

  @Delete('provider-keys/:id')
  @HttpCode(204)
  @ApiResponse({ status: 204, description: 'Deleted' })
  @ApiProblems(404)
  async deleteProviderKey(
    @CurrentPrincipal() principal: Principal,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    await this.keys.remove(principal.accountId, id);
  }

  @Get('usage')
  @ApiZodResponse(200, usageSchema, 'Consumption in the current month')
  usageOf(@CurrentPrincipal() principal: Principal) {
    return this.usage.get(principal);
  }
}
