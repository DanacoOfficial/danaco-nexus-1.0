// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/external-accounts/external-accounts.controller.ts
// Responsibility:   Implements external-accounts.controller.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type {
  DiscoveredSetup,
  Folder,
  MessageDetail,
  MessageSummary,
  Page,
} from '@nexus-mail/mail-connectors';
import { BodySchema, parse, QuerySchema } from '../http.js';
import { ServiceTokenGuard, Subject, UserTokenGuard } from '../service-auth.js';
import {
  type ExternalAccountView,
  type ExternalCapabilities,
  ExternalAccountsService,
  type UnifiedPage,
} from './external-accounts.service.js';
import {
  ActionBodySchema,
  DiscoveryQuerySchema,
  MessageListQuerySchema,
  MessageOpenQuerySchema,
  OAuthCancelSchema,
  OAuthCompleteSchema,
  OAuthStartSchema,
  PasswordAccountSchema,
  PasswordUpdateSchema,
  RenameSchema,
  SendBodySchema,
  UnifiedActionBodySchema,
  UnifiedQuerySchema,
} from './schemas.js';

/** Scheduled job (maintenance.sh, daily): seals stored sign-ins again with the current master key. */
@ApiTags('external-accounts')
@ApiBearerAuth()
@UseGuards(ServiceTokenGuard)
@Controller('v1/external-accounts/maintenance')
export class ExternalAccountsMaintenanceController {
  constructor(private readonly accounts: ExternalAccountsService) {}

  @Post('reseal')
  @HttpCode(200)
  reseal(): Promise<{ checked: number; resealed: number; failed: number }> {
    return this.accounts.resealCredentials();
  }
}

/**
 * Accounts at other providers of the signed-in person: add, sign in through the provider, read and
 * act on mail, and the combined inbox. The owner is always the subject of the Home token.
 */
@ApiTags('external-accounts')
@ApiBearerAuth()
@UseGuards(UserTokenGuard)
@Controller('v1/me/external-accounts')
export class MyExternalAccountsController {
  constructor(private readonly accounts: ExternalAccountsService) {}

  @Get()
  list(@Subject() subject: string): Promise<ExternalAccountView[]> {
    return this.accounts.list(subject);
  }

  @Get('capabilities')
  capabilities(): ExternalCapabilities {
    return this.accounts.capabilities();
  }

  @Get('discovery')
  @QuerySchema(DiscoveryQuerySchema)
  discovery(@Subject() subject: string, @Query() query: unknown): Promise<{ setups: DiscoveredSetup[] }> {
    return this.accounts.discover(subject, parse(DiscoveryQuerySchema, query).email);
  }

  @Post()
  @BodySchema(PasswordAccountSchema)
  add(@Subject() subject: string, @Body() body: unknown): Promise<ExternalAccountView> {
    return this.accounts.addWithPassword(subject, parse(PasswordAccountSchema, body));
  }

  @Post('oauth/start')
  @HttpCode(200)
  @BodySchema(OAuthStartSchema)
  startOAuth(@Subject() subject: string, @Body() body: unknown): Promise<{ authorizationUrl: string }> {
    const input = parse(OAuthStartSchema, body);
    return this.accounts.beginOAuth(subject, input.provider, input.loginHint);
  }

  @Post('oauth/complete')
  @HttpCode(200)
  @BodySchema(OAuthCompleteSchema)
  completeOAuth(@Subject() subject: string, @Body() body: unknown): Promise<ExternalAccountView> {
    const input = parse(OAuthCompleteSchema, body);
    return this.accounts.completeOAuth(subject, input.state, input.code);
  }

  @Post('oauth/cancel')
  @HttpCode(204)
  @BodySchema(OAuthCancelSchema)
  cancelOAuth(@Subject() subject: string, @Body() body: unknown): Promise<void> {
    return this.accounts.cancelOAuth(subject, parse(OAuthCancelSchema, body).state);
  }

  @Get('unified')
  @QuerySchema(UnifiedQuerySchema)
  unified(@Subject() subject: string, @Query() query: unknown): Promise<UnifiedPage> {
    return this.accounts.unified(subject, parse(UnifiedQuerySchema, query));
  }

  @Post('unified/actions')
  @HttpCode(204)
  @BodySchema(UnifiedActionBodySchema)
  unifiedAct(@Subject() subject: string, @Body() body: unknown): Promise<void> {
    const input = parse(UnifiedActionBodySchema, body);
    return this.accounts.unifiedAct(subject, input.items, input.action);
  }

  @Put(':id/password')
  @BodySchema(PasswordUpdateSchema)
  password(
    @Subject() subject: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: unknown,
  ): Promise<ExternalAccountView> {
    return this.accounts.updatePassword(subject, id, parse(PasswordUpdateSchema, body).password);
  }

  @Put(':id/name')
  @HttpCode(204)
  @BodySchema(RenameSchema)
  rename(
    @Subject() subject: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: unknown,
  ): Promise<void> {
    return this.accounts.rename(subject, id, parse(RenameSchema, body).displayName);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Subject() subject: string, @Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.accounts.remove(subject, id);
  }

  @Get(':id/folders')
  folders(@Subject() subject: string, @Param('id', ParseUUIDPipe) id: string): Promise<Folder[]> {
    return this.accounts.folders(subject, id);
  }

  @Get(':id/messages')
  @QuerySchema(MessageListQuerySchema)
  messages(
    @Subject() subject: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: unknown,
  ): Promise<Page<MessageSummary>> {
    return this.accounts.messages(subject, id, parse(MessageListQuerySchema, query));
  }

  @Get(':id/messages/:messageId')
  @QuerySchema(MessageOpenQuerySchema)
  message(
    @Subject() subject: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('messageId') messageId: string,
    @Query() query: unknown,
  ): Promise<MessageDetail> {
    return this.accounts.message(subject, id, parse(MessageOpenQuerySchema, query).folderId, messageId);
  }

  @Post(':id/actions')
  @HttpCode(204)
  @BodySchema(ActionBodySchema)
  act(
    @Subject() subject: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: unknown,
  ): Promise<void> {
    const input = parse(ActionBodySchema, body);
    return this.accounts.act(subject, id, input.folderId, input.ids, input.action);
  }

  @Post(':id/send')
  @HttpCode(204)
  @BodySchema(SendBodySchema)
  send(
    @Subject() subject: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: unknown,
  ): Promise<void> {
    const input = parse(SendBodySchema, body);
    return this.accounts.send(subject, id, {
      to: input.to.map((entry) => ({ ...(entry.name ? { name: entry.name } : {}), email: entry.email })),
      cc: input.cc.map((entry) => ({ ...(entry.name ? { name: entry.name } : {}), email: entry.email })),
      bcc: input.bcc.map((entry) => ({ ...(entry.name ? { name: entry.name } : {}), email: entry.email })),
      subject: input.subject,
      text: input.text,
      ...(input.html ? { html: input.html } : {}),
      ...(input.inReplyTo ? { inReplyTo: input.inReplyTo } : {}),
      ...(input.references ? { references: input.references } : {}),
    });
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
