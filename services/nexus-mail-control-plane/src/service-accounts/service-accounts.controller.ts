// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/service-accounts/service-accounts.controller.ts
// Responsibility:   Implements service-accounts.controller.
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
  Inject,
  Logger,
  Param,
  Post,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiSecurity, ApiTags } from '@nestjs/swagger';
import { StalwartError } from '@nexus-mail/stalwart-client';
import type { Response } from 'express';
import { z } from 'zod';
import { APP_CONFIG, type AppConfig } from '../config.js';
import { ControlPlaneStore } from '../database/store.js';
import { Actor, BodySchema, parse } from '../http.js';
import { AccountPurgeService, legalHoldKept } from '../mailboxes/account-purge.service.js';
import { MailboxesService } from '../mailboxes/mailboxes.service.js';
import { DomainProblem } from '../problem.js';
import { HomeEventGuard, HomeServiceGuard } from '../service-auth.js';

const SUBJECT = /^[A-Za-z0-9_.:@-]{1,200}$/;

/** Body of the contract `umowy/skrzynki` (Nexus Home): the part of the address before `@`. */
const CreateMailboxSchema = z.strictObject({
  nazwa: z.string().min(3).max(40),
  nazwa_wyswietlana: z.string().min(1).max(200).optional(),
});

export interface AccountMailbox {
  id: string;
  adres: string;
  sub: string;
}

function requireSubject(subject: string): string {
  if (!SUBJECT.test(subject)) throw new DomainProblem(400, 'invalid-subject', 'The subject is malformed');
  return subject;
}

/**
 * Creation of the personal mailbox for Nexus Home (ADR-0100). Home owns the account and
 * calls this once at registration; the bearer token is `HOME_SERVICE_TOKENS`. The gateway does not publish the
 * route (loopback only).
 */
@ApiTags('service')
@ApiBearerAuth()
@UseGuards(HomeServiceGuard)
@Controller('v1/service/accounts')
export class ServiceAccountsController {
  constructor(
    private readonly mailboxes: MailboxesService,
    private readonly purge: AccountPurgeService,
  ) {}

  /**
   * Removes the mailbox and every other trace of an account Home did not save after all (the same code as the
   * event `konto_usuniete`, ADR-0102). 204 also for an account without data; 409 `legal-hold` when a mailbox
   * under hold stays (the rest is removed, ADR-0110).
   */
  @Delete(':sub')
  @HttpCode(204)
  @ApiOperation({ summary: 'Removes the data of an account Home did not save (idempotent)' })
  async removeAccountData(@Param('sub') sub: string, @Actor() actor: string): Promise<void> {
    const removed = await this.purge.purge(requireSubject(sub), actor, { releaseUnused: true });
    if (removed.held > 0) throw legalHoldKept();
  }

  /**
   * Creates `<nazwa>@nexus.mail.pl` for the account: 201 with the mailbox, or 200 with the existing one when the
   * account already has a mailbox of that name. 409 `konto_ma_skrzynke` when it has one of another name,
   * 409 `adres_zajety` when the address belongs to someone else or is reserved, 422 `nazwa_niezgodna` when the
   * name breaks the address rules. No quota depends on the plan and no sending limit is set (ADR-0101).
   */
  @Post(':sub/mailbox')
  @ApiOperation({
    summary: 'Personal mailbox of a Nexus Home account (contract umowy/skrzynki, zalozSkrzynkeKonta)',
    description:
      'Creates <nazwa>@nexus.mail.pl for the account, idempotent per account. Bearer token HOME_SERVICE_TOKENS; ' +
      'loopback only, the gateway does not publish the route.',
  })
  @ApiResponse({ status: 200, description: 'The account already had this mailbox.' })
  @ApiResponse({ status: 201, description: 'Mailbox created.' })
  @ApiResponse({ status: 400, description: 'Body or sub malformed.' })
  @ApiResponse({ status: 401, description: 'Wrong service token.' })
  @ApiResponse({
    status: 409,
    description: 'adres_zajety (taken, reserved, kept after a deletion) or konto_ma_skrzynke (another name).',
  })
  @ApiResponse({ status: 422, description: 'nazwa_niezgodna: the name breaks the address rules.' })
  @ApiResponse({ status: 429, description: 'Request limit spent (Retry-After).' })
  @ApiResponse({
    status: 503,
    description:
      'serwer_poczty_niedostepny: the mail server does not answer; Home does not create the account.',
  })
  @BodySchema(CreateMailboxSchema)
  async createMailbox(
    @Param('sub') sub: string,
    @Body() body: unknown,
    @Actor() actor: string,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AccountMailbox> {
    const subject = requireSubject(sub);
    const input = parse(CreateMailboxSchema, body);
    const result = await this.mailboxes
      .createForAccount(subject, input.nazwa, actor, input.nazwa_wyswietlana)
      .catch((error: unknown) => {
        // Contract umowy/skrzynki: the mail server refusing the name is a clash (409 adres_zajety), and a mail
        // server that does not answer is 503, so Home does not create the account.
        if (error instanceof StalwartError) {
          if (error.status === 409) {
            throw new DomainProblem(
              409,
              'adres_zajety',
              'Address not available',
              'This address is not available.',
            );
          }
          if (![404, 422].includes(error.status)) {
            throw new DomainProblem(503, 'serwer_poczty_niedostepny', 'Mail server unavailable');
          }
        }
        throw error;
      });
    response.status(result.created ? 201 : 200).setHeader('cache-control', 'no-store');
    return { id: result.mailbox.id, adres: result.mailbox.address, sub: subject };
  }
}

const AccountEventSchema = z.object({
  id: z.uuid(),
  zdarzenie: z.enum(['konto_usuniete', 'dane_ponad_plan_do_usuniecia']),
  sub: z.string().regex(SUBJECT),
  czas: z.string().min(1).max(64).optional(),
  plan_docelowy: z.string().max(64).optional(),
  limity: z.record(z.string(), z.unknown()).optional(),
});

/**
 * Account events of Nexus Home (contract `umowy/konta`, webhook `zdarzeniaKonta`; ADR-0102, ADR-0103). Home
 * posts to this loopback address with `X-Nexus-Sekret` and repeats until it gets 200, so the handling is
 * idempotent: a repeated event finds nothing left to remove.
 */
@ApiTags('service')
@ApiSecurity('home-event-secret')
@UseGuards(HomeEventGuard)
@Controller('wewnetrzne/zdarzenia-konta')
export class AccountEventsController {
  private readonly logger = new Logger(AccountEventsController.name);

  constructor(
    private readonly purge: AccountPurgeService,
    private readonly store: ControlPlaneStore,
  ) {}

  @Post()
  @HttpCode(200)
  @ApiOperation({
    summary: 'Account event of Nexus Home (contract umowy/konta, zdarzeniaKonta)',
    description:
      'konto_usuniete: everything of the account is removed at once, the audit log included. ' +
      'dane_ponad_plan_do_usuniecia: nothing is removed, the free plan includes mail. Loopback only.',
  })
  @ApiResponse({ status: 200, description: 'Executed (or already executed).' })
  @ApiResponse({ status: 401, description: 'Wrong secret.' })
  @ApiResponse({
    status: 409,
    description:
      'legal-hold: a mailbox is under legal hold and stays, the rest of the account is removed; Home repeats the event.',
  })
  @ApiResponse({ status: 422, description: 'Unknown event or missing field.' })
  @BodySchema(AccountEventSchema)
  async receive(@Body() body: unknown, @Actor() actor: string): Promise<{ id: string; wykonano: true }> {
    const parsed = AccountEventSchema.safeParse(body);
    if (!parsed.success) {
      throw new DomainProblem(422, 'zdarzenie_niepoprawne', 'The event is unknown or incomplete');
    }
    const event = parsed.data;
    if (event.zdarzenie === 'konto_usuniete') {
      // Everything of the account goes at once, the audit log included. A mailbox under legal hold stays and
      // the answer is 409: Home tries again, because the removal is an obligation (ADR-0110).
      const removed = await this.purge.purge(event.sub, actor);
      this.logger.log({ event: 'account-event', id: event.id, kind: event.zdarzenie, ...removed });
      if (removed.held > 0) throw legalHoldKept();
    } else {
      // The free plan includes the mailbox and its mail and Nexus Mail holds no paid data: nothing is removed.
      await this.store.audit({ actor, action: 'account.over-plan-data', target: 'account' });
      this.logger.log({ event: 'account-event', id: event.id, kind: event.zdarzenie, removed: 0 });
    }
    return { id: event.id, wykonano: true };
  }
}

/**
 * The single source of the name rules for Nexus Home (contract umowy/skrzynki): Home asks here whether
 * `<nazwa>@PERSONAL_MAIL_DOMAIN` can go to a new account instead of keeping its own copy of the rules.
 */
@ApiTags('service')
@ApiBearerAuth()
@UseGuards(HomeServiceGuard)
@Controller('v1/service/addresses')
export class ServiceAddressesController {
  constructor(
    private readonly mailboxes: MailboxesService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  /**
   * `powod` is null when the name is free, otherwise the code of the refusal: too-short, too-long,
   * invalid-characters, invalid-dots, numeric-only, reserved, confusable or taken.
   */
  @Get(':nazwa')
  @ApiOperation({ summary: 'Whether a name is free for a new account (contract umowy/skrzynki)' })
  @ApiResponse({ status: 200, description: '{ dostepny, powod }.' })
  @ApiResponse({ status: 401, description: 'Wrong service token.' })
  async check(@Param('nazwa') nazwa: string): Promise<{ dostepny: boolean; powod: string | null }> {
    if (nazwa.length < 1 || nazwa.length > 64) {
      throw new DomainProblem(400, 'invalid-name', 'The name is malformed');
    }
    const result = await this.mailboxes.availability(nazwa, this.config.PERSONAL_MAIL_DOMAIN);
    return { dostepny: result.available, powod: result.reasonCode };
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
