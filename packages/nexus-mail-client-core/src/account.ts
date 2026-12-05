// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/account.ts
// Responsibility:   Implements account.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import {
  bearer,
  CalendarApi,
  ContactsApi,
  JmapClient,
  MailApi,
  NotesApi,
  SettingsApi,
  SharingApi,
} from '@nexus-mail/jmap-client';
import { isDevelopmentUrl } from './config.js';
import { SignedOutError } from './errors.js';

/** Source of the mail server token; null when the person has to sign in again. */
export type MailTokenSource = (forceRefresh: boolean) => Promise<string | null>;

/** A mailbox the session gives access to: the person's own, or one delegated to them. */
export interface AccessibleMailbox {
  id: string;
  name: string;
  personal: boolean;
}

/**
 * The signed-in person's account on the mail server: one JMAP client with bearer authorization and the
 * module APIs opened on first use (a server without calendars still serves mail).
 */
export class MailAccount {
  private calendarApi: Promise<CalendarApi> | undefined;
  private contactsApi: Promise<ContactsApi> | undefined;
  private notesApi: Promise<NotesApi> | undefined;
  private settingsApi: Promise<SettingsApi> | undefined;

  private constructor(
    readonly client: JmapClient,
    readonly mail: MailApi,
    /** True for an account opened without the server: every request fails the way a lost connection does. */
    readonly offline = false,
  ) {}

  static async open(
    sessionUrl: string,
    token: MailTokenSource,
    fetchImpl?: typeof fetch,
  ): Promise<MailAccount> {
    const client = new JmapClient({
      sessionUrl,
      sameOrigin: isDevelopmentUrl(sessionUrl),
      authorization: bearer(async (forceRefresh) => {
        const value = await token(forceRefresh);
        if (!value) throw new SignedOutError();
        return value;
      }),
      ...(fetchImpl ? { fetch: fetchImpl } : {}),
    });
    return new MailAccount(client, await MailApi.open(client));
  }

  /**
   * Stands in for the account while the server cannot be reached at start: the id is the one of the last session,
   * and every call fails with the network error, so the offline copy answers and changes wait in their queues.
   */
  static offline(sessionUrl: string, accountId: string): MailAccount {
    const client = new JmapClient({
      sessionUrl,
      fetch: () => Promise.reject(new TypeError('no connection')),
    });
    return new MailAccount(client, new MailApi(client, accountId), true);
  }

  /** Mailboxes of the session, the person's own first; the ones delegated to them follow (shared mailboxes). */
  accessibleMailboxes(): Promise<AccessibleMailbox[]> {
    return this.client.accounts();
  }

  /** The same session showing another mailbox of it, for example one a colleague delegated. */
  forMailbox(accountId: string): MailAccount {
    if (accountId === this.mail.accountId) return this;
    return new MailAccount(this.client, new MailApi(this.client, accountId), this.offline);
  }

  calendar(): Promise<CalendarApi> {
    this.calendarApi ??= CalendarApi.open(this.client);
    return this.calendarApi;
  }

  contacts(): Promise<ContactsApi> {
    this.contactsApi ??= ContactsApi.open(this.client);
    return this.contactsApi;
  }

  notes(): Promise<NotesApi> {
    this.notesApi ??= NotesApi.open(this.client);
    return this.notesApi;
  }

  /** Preferences stored once in the account (categories, sending, appearance), shared with every client. */
  settings(): Promise<SettingsApi> {
    this.settingsApi ??= SettingsApi.open(this.client);
    return this.settingsApi;
  }

  /** Delegation of this mailbox to other people (JMAP Sharing). */
  sharing(): SharingApi {
    return new SharingApi(this.client, this.mail.accountId);
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
