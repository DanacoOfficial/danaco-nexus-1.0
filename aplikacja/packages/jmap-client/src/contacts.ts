import type { JmapClient } from './client.js';
import { CAPABILITIES, type GetResponse, type Id, type QueryResponse, type SetResponse } from './types.js';

/** JMAP for Contacts (RFC 9610) address book. */
export interface AddressBook {
  id: Id;
  name: string;
  isDefault: boolean;
  isSubscribed: boolean;
  sortOrder: number;
}

/** The parts of a JSContact card (RFC 9553) Nexus clients read and write. */
export interface ContactCard {
  id: Id;
  addressBookIds: Record<Id, true>;
  name?: { full?: string; components?: { kind: string; value: string }[] } | null;
  emails?: Record<string, { address: string; label?: string }> | null;
  phones?: Record<string, { number: string; label?: string }> | null;
  organizations?: Record<string, { name?: string }> | null;
  notes?: Record<string, { note: string }> | null;
  updated?: string | null;
}

export type ContactInput = Omit<ContactCard, 'id'>;

const USING = [CAPABILITIES.contacts];

/** Name shown for a card: its full name, else its first address. */
export function contactName(card: Pick<ContactCard, 'name' | 'emails'>): string {
  return card.name?.full ?? Object.values(card.emails ?? {})[0]?.address ?? '';
}

/** Address book and contact card operations; each method is one JMAP request. */
export class ContactsApi {
  constructor(
    private readonly client: JmapClient,
    readonly accountId: Id,
  ) {}

  static async open(client: JmapClient): Promise<ContactsApi> {
    return new ContactsApi(client, await client.accountId(CAPABILITIES.contacts));
  }

  async addressBooks(): Promise<AddressBook[]> {
    const response = await this.client.call<GetResponse<AddressBook>>(
      'AddressBook/get',
      { accountId: this.accountId, ids: null },
      USING,
    );
    return response.list;
  }

  /**
   * Cards whose name or an address contains the typed text, sorted by name. Stalwart's text filter
   * matches whole words only and sorts by no name property, so a prefix typed in a recipient field
   * is matched here over the address book (fetched in one request, up to `scan` cards).
   */
  async search(text: string, limit = 20, scan = 1000): Promise<ContactCard[]> {
    const batch = this.client.batch();
    const query = batch.call<QueryResponse>(
      'ContactCard/query',
      { accountId: this.accountId, filter: null, limit: scan },
      USING,
    );
    const cards = batch.call<GetResponse<ContactCard>>(
      'ContactCard/get',
      { accountId: this.accountId, '#ids': query.ref('/ids') },
      USING,
    );
    await batch.send();
    const needle = text.toLowerCase();
    return cards
      .result()
      .list.filter((card) =>
        [card.name?.full ?? '', ...Object.values(card.emails ?? {}).map((entry) => entry.address)].some(
          (value) => value.toLowerCase().includes(needle),
        ),
      )
      .sort((a, b) => contactName(a).localeCompare(contactName(b)))
      .slice(0, limit);
  }

  async save(card: ContactInput, id?: Id): Promise<Id> {
    const response = await this.client.call<SetResponse<ContactCard>>(
      'ContactCard/set',
      id
        ? { accountId: this.accountId, update: { [id]: card } }
        : { accountId: this.accountId, create: { card } },
      USING,
    );
    const failure = id ? response.notUpdated?.[id] : response.notCreated?.['card'];
    if (failure) throw new Error(failure.description ?? failure.type);
    return id ?? (response.created?.['card'] as { id: Id }).id;
  }

  async remove(id: Id): Promise<void> {
    const response = await this.client.call<SetResponse<ContactCard>>(
      'ContactCard/set',
      { accountId: this.accountId, destroy: [id] },
      USING,
    );
    const failure = response.notDestroyed?.[id];
    if (failure) throw new Error(failure.description ?? failure.type);
  }
}
