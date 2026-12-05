// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/client/connection.ts
// Responsibility:   Implements connection.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import {
  AppPasswordsApi,
  CalendarApi,
  ContactsApi,
  contactName,
  JmapClient,
  JmapNetworkError,
  MailApi,
  NotesApi,
  reconnectDelay,
  SettingsApi,
  SharingApi,
  subscribe,
  TemplatesApi,
  WebPushApi,
} from '@nexus-mail/jmap-client';
import { ProtectedIndex } from '@nexus-mail/client-core';
import { IndexedDbStore, MemoryStore, Outbox, type OutboxEntry, SyncEngine } from '@nexus-mail/sync';
import { checkCompose, Composer, type Folders } from './composer';
import { mailChanged } from './desktop-notifications';
import { type LastSession, recallSession, rememberSession } from './last-session';
import { type Collaboration, createCollaboration } from './collaboration';
import { MailController } from './mail-controller';
import { MessageReader } from './message-reader';
import type { QueuedMessage } from './queued-message';
import { SettingsController } from './settings-controller';
import { browserLedger, UploadQueue } from './uploads';

export { addProposedEvent } from '@nexus-mail/client-core';

export interface Ready {
  client: JmapClient;
  controller: MailController;
  /** Text of encrypted messages opened in this tab, for the local search. */
  protectedIndex: ProtectedIndex;
  settings: SettingsController;
  api: MailApi;
  reader: MessageReader;
  uploads: UploadQueue;
  outbox: Outbox<QueuedMessage>;
  templates: TemplatesApi;
  /** Delegation of the user's own mailbox; null while a shared mailbox is shown. */
  sharing: SharingApi | null;
  contacts: ContactsApi | null;
  calendar: CalendarApi | null;
  notes: NotesApi;
  /** Offline copies and controllers of calendar, tasks, contacts and notes. */
  collaboration: Collaboration;
  appPasswords: AppPasswordsApi;
  mailAccounts: { id: string; name: string; personal: boolean }[];
  /** Account that writes and sends while a shared mailbox is shown (`personalSender`); null: the shown account. */
  sender: Sender | null;
  push: WebPushApi;
  stop: () => void;
  /** Sign-out: closes the replica and deletes the local copy of every account above. */
  forget: () => Promise<void>;
}

const RESYNC = 'resync';
/** Data types of the calendar and contacts panels, refreshed when another device changes them. */
const COLLABORATION_TYPES = ['CalendarEvent', 'Calendar', 'ContactCard', 'AddressBook'];

/**
 * Keeps the push stream open: a stream that ends or cannot open is retried with back-off, and
 * `onReconnected` runs after each successful reconnect. Returns the function that stops it.
 */
export function keepSubscribed(
  open: (onClose: () => void) => Promise<() => void>,
  onReconnected: () => void,
  delay: (attempt: number) => number = reconnectDelay,
): () => void {
  let stopped = false;
  let attempt = 0;
  let close: (() => void) | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  function retry() {
    close = null;
    if (!stopped) timer = setTimeout(connect, delay(attempt++));
  }
  function connect() {
    open(retry).then((stream) => {
      if (stopped) {
        stream();
        return;
      }
      close = stream;
      if (attempt > 0) onReconnected();
      attempt = 0;
    }, retry);
  }
  connect();
  return () => {
    stopped = true;
    clearTimeout(timer);
    close?.();
  };
}

/**
 * Settles once the deletion is done or queued: a database still open in another tab is
 * deleted when that tab closes, and a failed local cleanup must not block signing out.
 */
export function deleteReplica(factory: IDBFactory, name: string): Promise<void> {
  return new Promise((resolve) => {
    const deleting = factory.deleteDatabase(name);
    deleting.onsuccess = () => {
      resolve();
    };
    deleting.onerror = () => {
      resolve();
    };
    deleting.onblocked = () => {
      resolve();
    };
  });
}

/** "Name <address>" entries of the cards matching the typed text. */
export async function suggestAddresses(
  contacts: Pick<ContactsApi, 'search'>,
  text: string,
): Promise<string[]> {
  const cards = await contacts.search(text, 10);
  return cards.flatMap((card) =>
    Object.values(card.emails ?? {}).map((entry) => {
      const name = contactName({ name: card.name ?? null });
      return name ? `${name} <${entry.address}>` : entry.address;
    }),
  );
}

/** The mail account and the accounts of the session; offline, the ones the last visit remembered. */
async function sessionOf(
  client: JmapClient,
  accountId: string | undefined,
): Promise<{ api: MailApi; accounts: LastSession['accounts'] }> {
  try {
    const api = accountId ? new MailApi(client, accountId) : await MailApi.open(client);
    const accounts = await client.accounts();
    rememberSession({ accountId: api.accountId, accounts }, localStorage);
    return { api, accounts };
  } catch (error) {
    if (!(error instanceof JmapNetworkError)) throw error;
    const last = recallSession(localStorage);
    if (!last) throw error;
    return { api: new MailApi(client, accountId ?? last.accountId), accounts: last.accounts };
  }
}

export interface Sender {
  api: MailApi;
  folders: Folders;
}

/**
 * The personal account with its Drafts and Sent (ADR-0030, D28): the identity with the address of a shared mailbox
 * lives in the member's own account, and the shared account refuses `Identity/get` and submissions. Null when the
 * folders cannot be read (offline): the shown account is used.
 */
export async function personalSender(
  client: JmapClient,
  accounts: readonly { id: string; personal: boolean }[],
): Promise<Sender | null> {
  const own = accounts.find((account) => account.personal);
  if (!own) return null;
  const api = new MailApi(client, own.id);
  try {
    const { list } = await api.mailboxes();
    const drafts = list.find((mailbox) => mailbox.role === 'drafts')?.id;
    const sent = list.find((mailbox) => mailbox.role === 'sent')?.id;
    return drafts && sent ? { api, folders: { drafts, sent } } : null;
  } catch (error) {
    if (error instanceof JmapNetworkError) return null;
    throw error;
  }
}

/** Sends or saves a message that waited in the outbox, once the server can be reached. */
export function outboxDelivery(api: MailApi, folders: () => Folders | null) {
  return async (
    entry: OutboxEntry<QueuedMessage>,
    remember: (change: Partial<QueuedMessage>) => Promise<void> = () => Promise.resolve(),
  ): Promise<void> => {
    const place = folders();
    if (!place) throw new Error('mailbox folders not loaded');
    const { fields, identityId, sendAt, draftId, sealed, deliveryDraftId } = entry.payload;
    let adopted = draftId;
    if (deliveryDraftId) {
      // An earlier attempt stored the draft. Still in Drafts: continue with it. Gone from Drafts: the message was sent
      // (or the person deleted it), so it is not sent a second time.
      const found = (await api.emails([deliveryDraftId], ['mailboxIds'])).list[0];
      if (found && place.drafts in found.mailboxIds) adopted = deliveryDraftId;
      else if (entry.kind === 'send') return;
    }
    const composer = new Composer(api, place, { undoSeconds: 0, ...(adopted ? { draftId: adopted } : {}) });
    composer.onSaved = (id) => remember({ deliveryDraftId: id });
    if (sealed) {
      const bytes = Uint8Array.from(atob(sealed.message), (char) => char.charCodeAt(0));
      if (entry.kind === 'draft') await composer.saveRawDraft(bytes);
      else
        await composer.sendRaw(bytes, {
          identityId,
          from: sealed.from,
          recipients: sealed.recipients,
          ...(sendAt ? { sendAt: new Date(sendAt) } : {}),
        });
      return;
    }
    const check = checkCompose(fields, (await api.identities()).list);
    if (!check.draft) throw new Error(check.problem ?? 'invalid message');
    if (entry.kind === 'draft') await composer.saveDraft(check.draft);
    else await composer.send(check.draft, identityId, sendAt ? new Date(sendAt) : undefined);
  };
}

/** Connects the browser to the BFF (ADR-0021): same-origin JMAP, push over SSE, IndexedDB replica. */
export async function connect(
  accountId: string | undefined,
  onCollaboration: () => void,
  onMail: () => void,
): Promise<Ready> {
  const client = new JmapClient({
    sessionUrl: `${window.location.origin}/bff/jmap/session`,
    sameOrigin: true,
    sameOriginPrefix: '/bff',
    headers: { 'x-requested-with': 'nexus' },
  });
  const { api, accounts: mailAccounts } = await sessionOf(client, accountId);
  const id = api.accountId;
  const store = await IndexedDbStore.open(indexedDB, api.accountId);
  const sync = new SyncEngine(api, store);
  const personal = mailAccounts.find((account) => account.id === id)?.personal ?? true;
  const sender = personal ? null : await personalSender(client, mailAccounts);
  const settings = new SettingsController(
    personal ? await SettingsApi.open(client).catch(() => null) : null,
    localStorage,
  );
  // The text of encrypted messages opened in this tab is kept in memory only: the browser copy is not sealed at rest.
  const protectedIndex = new ProtectedIndex(new MemoryStore());
  const controller = new MailController(
    api,
    sync,
    () => new Date(),
    () => ({
      categories: settings.snapshot().settings.categories,
      conversations: settings.snapshot().settings.conversations,
    }),
    protectedIndex,
  );
  const contacts = await ContactsApi.open(client).catch(() => null);
  const calendar = await CalendarApi.open(client).catch(() => null);
  const notes = new NotesApi(client, api.accountId);
  const collaboration = await createCollaboration(client, store, { calendar, contacts, notes }, localStorage);
  const outbox = new Outbox<QueuedMessage>(store);
  await controller.start();
  void settings.load();
  controller.setOutbox((await outbox.list()).length);
  // Push is an improvement, not a precondition: the mailbox shows as soon as it is loaded and the
  // stream attaches in the background (a stream that cannot open does not block the interface).
  const stop = keepSubscribed(
    (onClose) =>
      subscribe(client, {
        types: ['Email', 'Mailbox', 'EmailSubmission', ...COLLABORATION_TYPES],
        onStateChange: (change) => {
          void controller.onStateChange(change);
          const types = Object.values(change.changed).flatMap((states) => Object.keys(states));
          if (types.some((type) => COLLABORATION_TYPES.includes(type))) onCollaboration();
          if (mailChanged(change.changed)) onMail();
        },
        onClose,
      }),
    () => {
      // Changes made while the stream was down: a state unlike the stored one makes the engine catch up.
      const changed = { [api.accountId]: { Email: RESYNC, Mailbox: RESYNC } };
      void controller.onStateChange({ '@type': 'StateChange', changed });
      onCollaboration();
    },
  );
  return {
    client,
    controller,
    protectedIndex,
    settings,
    api,
    reader: new MessageReader(api, sync),
    uploads: new UploadQueue(client, (sender?.api ?? api).accountId, browserLedger(localStorage)),
    outbox,
    templates: new TemplatesApi(client, api.accountId),
    sharing: personal ? new SharingApi(client, api.accountId) : null,
    contacts,
    calendar,
    notes,
    collaboration,
    appPasswords: new AppPasswordsApi(client, api.accountId),
    mailAccounts,
    sender,
    push: new WebPushApi(client),
    stop,
    forget: async () => {
      stop();
      store.close();
      const ids = new Set([api.accountId, ...mailAccounts.map((account) => account.id)]);
      await Promise.all([...ids].map((each) => deleteReplica(indexedDB, IndexedDbStore.databaseName(each))));
    },
  };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
