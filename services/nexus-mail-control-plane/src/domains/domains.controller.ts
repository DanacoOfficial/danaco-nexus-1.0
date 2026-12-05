// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/domains/domains.controller.ts
// Responsibility:   Implements domains.controller.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { Body, Controller, Delete, Get, HttpCode, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { formatZoneFile, type ZoneRecord } from '@nexus-mail/dns-zone';
import { z } from 'zod';
import { Actor, BodySchema, parse } from '../http.js';
import { ServiceTokenGuard, Subject, UserTokenGuard } from '../service-auth.js';
import { DomainsService, type DomainView, type VerificationResult } from './domains.service.js';

const CreateDomainSchema = z.object({
  name: z.string().min(3).max(253),
  organizationId: z.uuid().nullable().default(null),
});

@ApiTags('domains')
@ApiBearerAuth()
@UseGuards(ServiceTokenGuard)
@Controller('v1/domains')
export class DomainsController {
  constructor(private readonly domains: DomainsService) {}

  @Get()
  list(): Promise<DomainView[]> {
    return this.domains.list();
  }

  @Post('maintenance/advance-dkim')
  @HttpCode(200)
  advanceAll(): Promise<{ domains: number; failed: number }> {
    return this.domains.advanceAllDkim();
  }

  /** TXT records for the report domain's zone that authorize reports of the verified customer domains. */
  @Get('report-authorizations')
  reportAuthorizations(): Promise<{ records: ZoneRecord[]; zoneFile: string }> {
    return this.domains.reportAuthorizations();
  }

  @Post()
  @BodySchema(CreateDomainSchema)
  create(@Body() body: unknown, @Actor() actor: string): Promise<DomainView> {
    const input = parse(CreateDomainSchema, body);
    return this.domains.create(input.name, input.organizationId, actor);
  }

  @Get(':name')
  get(@Param('name') name: string): Promise<DomainView> {
    return this.domains.get(name);
  }

  /** Records for the DNS wizard, grouped by purpose, plus a ready-to-import zone fragment. */
  @Get(':name/dns')
  async dns(@Param('name') name: string): Promise<{ records: ZoneRecord[]; zoneFile: string }> {
    const view = await this.domains.get(name);
    const records = await this.domains.records(view.name);
    return { records, zoneFile: formatZoneFile(view.name, records) };
  }

  @Post(':name/verify')
  @HttpCode(200)
  verify(@Param('name') name: string, @Actor() actor: string): Promise<VerificationResult> {
    return this.domains.verify(name, actor);
  }

  @Post(':name/dkim/rotate')
  @HttpCode(200)
  rotate(@Param('name') name: string, @Actor() actor: string): Promise<DomainView> {
    return this.domains.rotateDkim(name, actor);
  }

  @Post(':name/dkim/advance')
  @HttpCode(200)
  advance(@Param('name') name: string): Promise<DomainView> {
    return this.domains.advanceDkim(name);
  }

  @Delete(':name')
  @HttpCode(204)
  remove(@Param('name') name: string, @Actor() actor: string): Promise<void> {
    return this.domains.remove(name, actor);
  }
}

const SelfDomainSchema = z.object({ name: z.string().min(3).max(253) });

/**
 * Custom domains of the signed-in person (Account Center, ADR-0022): add a domain, follow the DNS
 * wizard, verify ownership and remove it.
 */
@ApiTags('me')
@ApiBearerAuth()
@UseGuards(UserTokenGuard)
@Controller('v1/me/domains')
export class MyDomainsController {
  constructor(private readonly domains: DomainsService) {}

  @Get()
  list(@Subject() subject: string): Promise<DomainView[]> {
    return this.domains.listForSelf(subject);
  }

  @Post()
  @BodySchema(SelfDomainSchema)
  create(@Body() body: unknown, @Subject() subject: string): Promise<DomainView> {
    return this.domains.createForSelf(parse(SelfDomainSchema, body).name, subject);
  }

  @Get(':name/dns')
  async dns(
    @Param('name') name: string,
    @Subject() subject: string,
  ): Promise<{ records: ZoneRecord[]; zoneFile: string }> {
    const owned = await this.domains.requireOwned(name, subject);
    const records = await this.domains.records(owned);
    return { records, zoneFile: formatZoneFile(owned, records) };
  }

  @Post(':name/verify')
  @HttpCode(200)
  async verify(@Param('name') name: string, @Subject() subject: string): Promise<VerificationResult> {
    return this.domains.verify(await this.domains.requireOwned(name, subject), subject);
  }

  @Delete(':name')
  @HttpCode(204)
  remove(@Param('name') name: string, @Subject() subject: string): Promise<void> {
    return this.domains.removeForSelf(name, subject);
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
