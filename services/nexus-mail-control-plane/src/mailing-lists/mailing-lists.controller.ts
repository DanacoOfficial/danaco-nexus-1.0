// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/mailing-lists/mailing-lists.controller.ts
// Responsibility:   Implements mailing-lists.controller.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { Actor, BodySchema, parse } from '../http.js';
import { ServiceTokenGuard, Subject, UserTokenGuard } from '../service-auth.js';
import { type MailingListView, MailingListsService } from './mailing-lists.service.js';

const CreateListSchema = z.object({
  localPart: z.string().min(1).max(64),
  recipients: z.array(z.string().max(320)).max(5000),
  description: z.string().max(200).optional(),
});
const RecipientsSchema = z.object({ recipients: z.array(z.string().max(320)).max(5000) });

@ApiTags('mailing-lists')
@ApiBearerAuth()
@UseGuards(ServiceTokenGuard)
@Controller('v1/domains/:domain/lists')
export class MailingListsController {
  constructor(private readonly lists: MailingListsService) {}

  @Get()
  list(@Param('domain') domain: string): Promise<MailingListView[]> {
    return this.lists.list(domain);
  }

  @Post()
  @BodySchema(CreateListSchema)
  create(
    @Param('domain') domain: string,
    @Body() body: unknown,
    @Actor() actor: string,
  ): Promise<MailingListView> {
    return this.lists.create({ ...parse(CreateListSchema, body), domain }, actor);
  }

  @Put(':id/recipients')
  @BodySchema(RecipientsSchema)
  recipients(
    @Param('domain') domain: string,
    @Param('id') id: string,
    @Body() body: unknown,
    @Actor() actor: string,
  ): Promise<MailingListView> {
    return this.lists.setRecipients(id, domain, parse(RecipientsSchema, body).recipients, actor);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param('domain') domain: string, @Param('id') id: string, @Actor() actor: string): Promise<void> {
    return this.lists.remove(id, domain, actor);
  }
}

const SelfListSchema = CreateListSchema.extend({ domain: z.string().min(3).max(253) });

/** Groups of the signed-in person (Account Center, ADR-0022); the owner is the token subject. */
@ApiTags('me')
@ApiBearerAuth()
@UseGuards(UserTokenGuard)
@Controller('v1/me/lists')
export class MyListsController {
  constructor(private readonly lists: MailingListsService) {}

  @Get()
  list(@Subject() subject: string): Promise<MailingListView[]> {
    return this.lists.listForSelf(subject);
  }

  @Post()
  @BodySchema(SelfListSchema)
  create(@Body() body: unknown, @Subject() subject: string): Promise<MailingListView> {
    return this.lists.createForSelf(parse(SelfListSchema, body), subject);
  }

  @Put(':id/recipients')
  @BodySchema(RecipientsSchema)
  recipients(
    @Param('id') id: string,
    @Body() body: unknown,
    @Subject() subject: string,
  ): Promise<MailingListView> {
    return this.lists.setRecipientsForSelf(id, parse(RecipientsSchema, body).recipients, subject);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id') id: string, @Subject() subject: string): Promise<void> {
    return this.lists.removeForSelf(id, subject);
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
