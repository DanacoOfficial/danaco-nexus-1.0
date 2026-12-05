// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/booking/booking-grants.controller.ts
// Responsibility:   Implements booking-grants.controller.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { Controller, Delete, HttpCode, Param, Post, Put, Res, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { MailTokensService, type MailToken } from '../mail-tokens/mail-tokens.service.js';
import { DomainProblem } from '../problem.js';
import { BookingServiceGuard, Subject, UserTokenGuard } from '../service-auth.js';
import { ControlPlaneStore } from '../database/store.js';

const SUBJECT = /^[A-Za-z0-9_.:@-]{1,200}$/;

/** A person's consent that the webmail answers for their booking page (ADR-0076). */
@ApiTags('booking')
@ApiBearerAuth()
@UseGuards(UserTokenGuard)
@Controller('v1/me/booking-grant')
export class MyBookingGrantController {
  constructor(
    private readonly store: ControlPlaneStore,
    private readonly tokens: MailTokensService,
  ) {}

  /** Records the consent; the person needs a mailbox, whose address the answer names. */
  @Put()
  async grant(@Subject() subject: string): Promise<{ address: string }> {
    const mailbox = await this.tokens.signInMailbox(subject);
    if (!mailbox)
      throw new DomainProblem(409, 'no-mailbox', 'The account has no mailbox yet', 'Create a mailbox first');
    await this.store.insertBookingGrant(subject);
    return { address: mailbox.address };
  }

  @Delete()
  @HttpCode(204)
  async revoke(@Subject() subject: string): Promise<void> {
    await this.store.deleteBookingGrant(subject);
  }
}

/**
 * Mail token for the calendar of a person who allowed booking pages. Only the webmail's own token
 * (`BOOKING_SERVICE_TOKENS`) opens it, and it opens nothing else of the control plane.
 */
@ApiTags('booking')
@ApiBearerAuth()
@UseGuards(BookingServiceGuard)
@Controller('v1/booking-grants')
export class BookingTokenController {
  constructor(private readonly tokens: MailTokensService) {}

  @Post(':subject/mail-token')
  @HttpCode(200)
  issue(
    @Param('subject') subject: string,
    @Res({ passthrough: true }) response: Response,
  ): Promise<MailToken> {
    if (!SUBJECT.test(subject)) throw new DomainProblem(400, 'invalid-subject', 'The subject is malformed');
    response.setHeader('cache-control', 'no-store');
    return this.tokens.issueForBooking(subject);
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
