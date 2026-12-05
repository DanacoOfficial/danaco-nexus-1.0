// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/mail-tokens/mail-tokens.controller.ts
// Responsibility:   Implements mail-tokens.controller.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { Controller, Get, Headers, HttpCode, Post, Res, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiExcludeController, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import type { JWK } from 'jose';
import { DomainProblem } from '../problem.js';
import { RATE_RULES, RequestLimiter } from '../rate-limit/request-limiter.js';
import { HomeToken, SessionId, Subject, UserTokenGuard } from '../service-auth.js';
import { type MailToken, MailTokensService } from './mail-tokens.service.js';

/** Issuer documents Stalwart's OIDC directory reads at start-up and on every settings reload. */
@ApiExcludeController()
@Controller('mail-tokens')
export class MailTokenIssuerController {
  constructor(private readonly tokens: MailTokensService) {}

  @Get('.well-known/openid-configuration')
  discovery(@Res({ passthrough: true }) response: Response): Record<string, unknown> {
    response.setHeader('cache-control', 'public, max-age=300');
    return this.tokens.discovery();
  }

  @Get('jwks')
  keys(@Res({ passthrough: true }) response: Response): Promise<{ keys: JWK[] }> {
    response.setHeader('cache-control', 'public, max-age=300');
    return this.tokens.keySet();
  }

  @Get('userinfo')
  async userinfo(
    @Headers('authorization') authorization: string | undefined,
  ): Promise<{ sub: string; email: string; name: string }> {
    const token = authorization?.startsWith('Bearer ') ? authorization.slice(7).trim() : '';
    const claims = token ? await this.tokens.userinfo(token) : null;
    if (!claims) throw new DomainProblem(401, 'unauthorized', 'Mail token missing or invalid');
    return claims;
  }
}

/** A person's Nexus Home token exchanged for a token of the mail server (JMAP, IMAP, SMTP). */
@ApiTags('me')
@ApiBearerAuth()
@UseGuards(UserTokenGuard)
@Controller('v1/me/mail-token')
export class MyMailTokenController {
  constructor(
    private readonly tokens: MailTokensService,
    private readonly limiter: RequestLimiter,
  ) {}

  @Post()
  @HttpCode(200)
  issue(
    @Subject() subject: string,
    @HomeToken() homeToken: string,
    @SessionId() sessionId: string | null,
    @Res({ passthrough: true }) response: Response,
  ): Promise<MailToken> {
    response.setHeader('cache-control', 'no-store');
    // Every exchange asks Nexus Home, so it has a limit of its own next to the general one of the person.
    this.limiter.take(RATE_RULES.mailToken, subject);
    return this.tokens.issue(subject, homeToken, sessionId);
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
