import { bearer, CalendarApi, ContactsApi, JmapClient, MailApi, NotesApi } from '@nexus-mail/jmap-client';
import { SignedOutError } from './errors.js';

/** Source of the mail server token; null when the person has to sign in again. */
export type MailTokenSource = (forceRefresh: boolean) => Promise<string | null>;

/**
 * The signed-in person's account on the mail server: one JMAP client with bearer authorization and the
 * module APIs opened on first use (a server without calendars still serves mail).
 */
export class MailAccount {
  private calendarApi: Promise<CalendarApi> | undefined;
  private contactsApi: Promise<ContactsApi> | undefined;
  private notesApi: Promise<NotesApi> | undefined;

  private constructor(
    readonly client: JmapClient,
    readonly mail: MailApi,
  ) {}

  static async open(
    sessionUrl: string,
    token: MailTokenSource,
    fetchImpl?: typeof fetch,
  ): Promise<MailAccount> {
    const client = new JmapClient({
      sessionUrl,
      authorization: bearer(async (forceRefresh) => {
        const value = await token(forceRefresh);
        if (!value) throw new SignedOutError();
        return value;
      }),
      ...(fetchImpl ? { fetch: fetchImpl } : {}),
    });
    return new MailAccount(client, await MailApi.open(client));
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
}
