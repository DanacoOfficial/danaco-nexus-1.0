import {
  type ArgumentsHost,
  Body,
  Catch,
  Controller,
  Delete,
  type ExceptionFilter,
  Get,
  HttpCode,
  HttpException,
  Inject,
  Param,
  Post,
  Put,
  Query,
  Req,
} from '@nestjs/common';
import { isRole } from '@nexus-mail/rbac';
import type { Request, Response } from 'express';
import { z } from 'zod';
import { bearerToken, type TokenVerifier } from './auth.js';
import { PortalDenied, PortalNotFound, type PortalService } from './portal.service.js';
import { UpstreamError } from './upstream.js';

export const PORTAL = Symbol('PORTAL');
export const VERIFIER = Symbol('VERIFIER');

const PROBLEM_BASE = 'https://docs.danaco-nexus.pl/nexus-mail/problems/';

class Unauthorized extends Error {}
class Invalid extends Error {}

const Organization = z.uuid();
const DomainBody = z.object({ name: z.string().min(3).max(253) });
const RoleBody = z.object({ role: z.string().refine(isRole) });
const DAY_MS = 86_400_000;
const MailboxId = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/);
const QuotaBody = z.object({
  quotaBytes: z
    .number()
    .int()
    .min(0)
    .max(1024 ** 4),
});
const FlagBody = z.object({ enabled: z.boolean() });
const DomainName = z.string().regex(/^[a-z0-9.-]{3,253}$/);
const Recipients = z.array(z.email()).max(5000);
const ListBody = z.object({ localPart: z.string().regex(/^[a-z0-9._-]{1,64}$/), recipients: Recipients });
const RecipientsBody = z.object({ recipients: Recipients });
const AliasesBody = z.object({ aliases: z.array(z.email()).max(50) });
const PolicyBody = z
  .object({ mfaRequired: z.boolean(), passwordMinLength: z.number().int().min(8).max(128) })
  .partial();
const SharedMailboxBody = z.object({
  localPart: z.string().regex(/^[a-z0-9._-]{1,64}$/),
  domain: DomainName,
  displayName: z.string().trim().min(1).max(200).optional(),
});
const SharedMemberBody = z.object({ address: z.email(), rights: z.enum(['read', 'read-send']) });
const RetentionBody = z.object({ retentionDays: z.number().int().min(1).max(3650).nullable() });
/** JMAP ids of Stalwart mailboxes (accounts) and messages. */
const JmapId = z.string().regex(/^[A-Za-z0-9_-]{1,200}$/);
const QuarantineQuery = z.object({ limit: z.coerce.number().int().min(1).max(500).default(100) });
/** One of address or Message-ID; the range defaults to the last day. */
const TraceQuerySchema = z
  .object({
    address: z.email().optional(),
    messageId: z.string().min(1).max(500).optional(),
    from: z.iso.datetime({ offset: true }).optional(),
    to: z.iso.datetime({ offset: true }).optional(),
    limit: z.coerce.number().int().min(1).max(1000).default(200),
  })
  .refine((query) => query.address !== undefined || query.messageId !== undefined);

function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) throw new Invalid();
  return result.data;
}

/** RFC 9457 problems; the detail never carries upstream text or personal data. */
@Catch()
export class ProblemFilter implements ExceptionFilter {
  /** `log` receives failures (5xx and upstream refusals) as fields only: no messages, no personal data. */
  constructor(private readonly log: (fields: Record<string, unknown>) => void = () => undefined) {}

  catch(error: unknown, host: ArgumentsHost): void {
    const context = host.switchToHttp();
    const response = context.getResponse<Response>();
    const request = context.getRequest<Request>();
    const instance = request.originalUrl;
    const [status, type, title] =
      error instanceof Unauthorized
        ? [401, 'unauthorized', 'Unauthorized']
        : error instanceof Invalid
          ? [400, 'invalid-request', 'Bad Request']
          : error instanceof PortalDenied
            ? [403, 'forbidden', 'Forbidden']
            : error instanceof PortalNotFound
              ? [404, 'not-found', 'Not Found']
              : error instanceof UpstreamError && [404, 409, 422].includes(error.status)
                ? [error.status, 'upstream-rejected', 'The request was rejected']
                : error instanceof UpstreamError
                  ? [502, 'upstream-failed', 'Bad Gateway']
                  : error instanceof HttpException
                    ? [error.getStatus(), 'http', error.message]
                    : [500, 'internal', 'Internal Server Error'];
    if (status >= 500 || error instanceof UpstreamError)
      this.log({
        event: 'request.failed',
        method: request.method,
        route: request.route ? String((request.route as { path: unknown }).path) : null,
        status,
        error: error instanceof Error ? error.name : typeof error,
        // `upstream`, not `service`: the logger's own `service` field names admin-api.
        ...(error instanceof UpstreamError ? { upstream: error.service, upstreamStatus: error.status } : {}),
      });
    response
      .status(status)
      .set({
        'content-type': 'application/problem+json',
        ...(status === 401 ? { 'www-authenticate': 'Bearer' } : {}),
      })
      .send(JSON.stringify({ type: PROBLEM_BASE + type, title, status, instance }));
  }
}

@Controller('v1')
export class PortalController {
  constructor(
    @Inject(PORTAL) private readonly portal: PortalService,
    @Inject(VERIFIER) private readonly verify: TokenVerifier,
  ) {}

  private async subject(request: Request): Promise<string> {
    const token = bearerToken(request.headers.authorization);
    const subject = token ? await this.verify(token) : null;
    if (!subject) throw new Unauthorized();
    return subject;
  }

  @Get('me')
  async me(@Req() request: Request) {
    const subject = await this.subject(request);
    return { subject, roles: await this.portal.me(subject) };
  }

  @Get('organizations/:org/admins')
  async admins(@Req() request: Request, @Param('org') org: string) {
    return this.portal.admins(await this.subject(request), parse(Organization, org));
  }

  @Put('organizations/:org/admins/:subject')
  @HttpCode(204)
  async grant(
    @Req() request: Request,
    @Param('org') org: string,
    @Param('subject') target: string,
    @Body() body: unknown,
  ): Promise<void> {
    const { role } = parse(RoleBody, body);
    await this.portal.grant(await this.subject(request), parse(Organization, org), target, role);
  }

  @Delete('organizations/:org/admins/:subject')
  @HttpCode(204)
  async revoke(
    @Req() request: Request,
    @Param('org') org: string,
    @Param('subject') target: string,
  ): Promise<void> {
    await this.portal.revoke(await this.subject(request), parse(Organization, org), target);
  }

  @Get('organizations/:org/audit')
  async audit(@Req() request: Request, @Param('org') org: string, @Query('limit') limit?: string) {
    const count = parse(z.coerce.number().int().min(1).max(500).default(100), limit);
    return this.portal.auditLog(await this.subject(request), parse(Organization, org), count);
  }

  @Get('organizations/:org/domains')
  async domains(@Req() request: Request, @Param('org') org: string) {
    return this.portal.domains(await this.subject(request), parse(Organization, org));
  }

  @Post('organizations/:org/domains')
  async addDomain(@Req() request: Request, @Param('org') org: string, @Body() body: unknown) {
    const { name } = parse(DomainBody, body);
    return this.portal.addDomain(await this.subject(request), parse(Organization, org), name);
  }

  @Get('organizations/:org/users')
  async users(@Req() request: Request, @Param('org') org: string, @Query('query') query?: string) {
    return this.portal.users(await this.subject(request), parse(Organization, org), query ?? '');
  }

  @Get('organizations/:org/trace')
  async trace(@Req() request: Request, @Param('org') org: string, @Query() query: Record<string, unknown>) {
    const input = parse(TraceQuerySchema, query);
    const to = input.to ?? new Date().toISOString();
    const from = input.from ?? new Date(Date.parse(to) - DAY_MS).toISOString();
    return this.portal.trace(await this.subject(request), parse(Organization, org), {
      from,
      to,
      limit: input.limit,
      ...(input.address ? { address: input.address.toLowerCase() } : {}),
      ...(input.messageId ? { messageId: input.messageId } : {}),
    });
  }

  @Get('organizations/:org/domains/:domain/lists')
  async lists(@Req() request: Request, @Param('org') org: string, @Param('domain') domain: string) {
    return this.portal.lists(
      await this.subject(request),
      parse(Organization, org),
      parse(DomainName, domain),
    );
  }

  @Post('organizations/:org/domains/:domain/lists')
  async createList(
    @Req() request: Request,
    @Param('org') org: string,
    @Param('domain') domain: string,
    @Body() body: unknown,
  ) {
    const { localPart, recipients } = parse(ListBody, body);
    return this.portal.createList(
      await this.subject(request),
      parse(Organization, org),
      parse(DomainName, domain),
      localPart,
      recipients,
    );
  }

  @Put('organizations/:org/domains/:domain/lists/:id/recipients')
  async listRecipients(
    @Req() request: Request,
    @Param('org') org: string,
    @Param('domain') domain: string,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const { recipients } = parse(RecipientsBody, body);
    return this.portal.setListRecipients(
      await this.subject(request),
      parse(Organization, org),
      parse(DomainName, domain),
      parse(MailboxId, id),
      recipients,
    );
  }

  @Delete('organizations/:org/domains/:domain/lists/:id')
  @HttpCode(204)
  async deleteList(
    @Req() request: Request,
    @Param('org') org: string,
    @Param('domain') domain: string,
    @Param('id') id: string,
  ): Promise<void> {
    await this.portal.deleteList(
      await this.subject(request),
      parse(Organization, org),
      parse(DomainName, domain),
      parse(MailboxId, id),
    );
  }

  @Get('organizations/:org/policy')
  async policy(@Req() request: Request, @Param('org') org: string) {
    return this.portal.policy(await this.subject(request), parse(Organization, org));
  }

  @Put('organizations/:org/policy')
  async setPolicy(@Req() request: Request, @Param('org') org: string, @Body() body: unknown) {
    const policy = parse(PolicyBody, body);
    return this.portal.setPolicy(await this.subject(request), parse(Organization, org), {
      ...(policy.mfaRequired !== undefined ? { mfaRequired: policy.mfaRequired } : {}),
      ...(policy.passwordMinLength !== undefined ? { passwordMinLength: policy.passwordMinLength } : {}),
    });
  }

  @Get('organizations/:org/overview')
  async overview(@Req() request: Request, @Param('org') org: string) {
    return this.portal.overview(await this.subject(request), parse(Organization, org));
  }

  @Get('organizations/:org/retention')
  async retention(@Req() request: Request, @Param('org') org: string) {
    return this.portal.retention(await this.subject(request), parse(Organization, org));
  }

  @Put('organizations/:org/retention')
  async setRetention(@Req() request: Request, @Param('org') org: string, @Body() body: unknown) {
    const { retentionDays } = parse(RetentionBody, body);
    return this.portal.setRetention(await this.subject(request), parse(Organization, org), retentionDays);
  }

  @Get('organizations/:org/quarantine')
  async quarantine(@Req() request: Request, @Param('org') org: string, @Query() query: unknown) {
    const { limit } = parse(QuarantineQuery, query);
    return this.portal.quarantine(await this.subject(request), parse(Organization, org), limit);
  }

  @Post('organizations/:org/quarantine/:mailbox/:email/release')
  @HttpCode(204)
  async releaseQuarantined(
    @Req() request: Request,
    @Param('org') org: string,
    @Param('mailbox') mailbox: string,
    @Param('email') email: string,
  ): Promise<void> {
    await this.portal.releaseQuarantined(
      await this.subject(request),
      parse(Organization, org),
      parse(JmapId, mailbox),
      parse(JmapId, email),
    );
  }

  @Delete('organizations/:org/quarantine/:mailbox/:email')
  @HttpCode(204)
  async deleteQuarantined(
    @Req() request: Request,
    @Param('org') org: string,
    @Param('mailbox') mailbox: string,
    @Param('email') email: string,
  ): Promise<void> {
    await this.portal.deleteQuarantined(
      await this.subject(request),
      parse(Organization, org),
      parse(JmapId, mailbox),
      parse(JmapId, email),
    );
  }

  @Get('organizations/:org/shared-mailboxes')
  async sharedMailboxes(@Req() request: Request, @Param('org') org: string) {
    return this.portal.sharedMailboxes(await this.subject(request), parse(Organization, org));
  }

  @Post('organizations/:org/shared-mailboxes')
  async createSharedMailbox(@Req() request: Request, @Param('org') org: string, @Body() body: unknown) {
    const input = parse(SharedMailboxBody, body);
    return this.portal.createSharedMailbox(await this.subject(request), parse(Organization, org), {
      localPart: input.localPart,
      domain: input.domain,
      ...(input.displayName !== undefined ? { displayName: input.displayName } : {}),
    });
  }

  @Delete('organizations/:org/shared-mailboxes/:mailbox')
  @HttpCode(204)
  async deleteSharedMailbox(
    @Req() request: Request,
    @Param('org') org: string,
    @Param('mailbox') mailbox: string,
  ): Promise<void> {
    await this.portal.deleteSharedMailbox(
      await this.subject(request),
      parse(Organization, org),
      parse(MailboxId, mailbox),
    );
  }

  @Put('organizations/:org/shared-mailboxes/:mailbox/members')
  async grantSharedMailbox(
    @Req() request: Request,
    @Param('org') org: string,
    @Param('mailbox') mailbox: string,
    @Body() body: unknown,
  ) {
    const { address, rights } = parse(SharedMemberBody, body);
    return this.portal.grantSharedMailbox(
      await this.subject(request),
      parse(Organization, org),
      parse(MailboxId, mailbox),
      address.toLowerCase(),
      rights,
    );
  }

  @Delete('organizations/:org/shared-mailboxes/:mailbox/members/:member')
  @HttpCode(204)
  async revokeSharedMailbox(
    @Req() request: Request,
    @Param('org') org: string,
    @Param('mailbox') mailbox: string,
    @Param('member') member: string,
  ): Promise<void> {
    await this.portal.revokeSharedMailbox(
      await this.subject(request),
      parse(Organization, org),
      parse(MailboxId, mailbox),
      parse(MailboxId, member),
    );
  }

  @Get('users/:id/mailboxes')
  async mailboxes(@Req() request: Request, @Param('id') id: string) {
    return this.portal.mailboxes(await this.subject(request), parse(z.uuid(), id));
  }

  @Put('mailboxes/:id/quota')
  async quota(@Req() request: Request, @Param('id') id: string, @Body() body: unknown) {
    const { quotaBytes } = parse(QuotaBody, body);
    return this.portal.setQuota(await this.subject(request), parse(MailboxId, id), quotaBytes);
  }

  @Put('mailboxes/:id/aliases')
  async aliases(@Req() request: Request, @Param('id') id: string, @Body() body: unknown) {
    const { aliases } = parse(AliasesBody, body);
    return this.portal.setAliases(await this.subject(request), parse(MailboxId, id), aliases);
  }

  @Put('mailboxes/:id/legal-hold')
  async legalHold(@Req() request: Request, @Param('id') id: string, @Body() body: unknown) {
    const { enabled } = parse(FlagBody, body);
    return this.portal.setLegalHold(await this.subject(request), parse(MailboxId, id), enabled);
  }

  @Put('mailboxes/:id/suspended')
  async suspended(@Req() request: Request, @Param('id') id: string, @Body() body: unknown) {
    const { enabled } = parse(FlagBody, body);
    return this.portal.setSuspended(await this.subject(request), parse(MailboxId, id), enabled);
  }

  @Post('users/:id/disable')
  @HttpCode(204)
  async disable(@Req() request: Request, @Param('id') id: string): Promise<void> {
    await this.portal.disableUser(await this.subject(request), parse(z.uuid(), id));
  }
}
