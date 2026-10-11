import type { JmapClient } from './client.js';
import { CAPABILITIES, type GetResponse, type Id, type QueryResponse, type SetResponse } from './types.js';

/** What a delegate may do in the mailbox: read it, or read it and send mail as its owner. */
export type DelegateAccess = 'read' | 'read-send';

export interface Principal {
  id: Id;
  name: string;
  email: string;
}

export interface Delegate extends Principal {
  access: DelegateAccess;
}

const READ_RIGHTS = { mayReadItems: true, maySetSeen: true, maySetKeywords: true } as const;

/** JMAP Sharing rights (RFC 4314 ACL on folders) of each access level. */
export const DELEGATE_RIGHTS: Record<DelegateAccess, Record<string, boolean>> = {
  read: { ...READ_RIGHTS },
  'read-send': { ...READ_RIGHTS, mayAddItems: true, mayRemoveItems: true, maySubmit: true },
};

const SHARING = [CAPABILITIES.core, CAPABILITIES.mail, CAPABILITIES.principals, CAPABILITIES.share];

interface SharedFolder {
  id: Id;
  shareWith?: Record<Id, Record<string, boolean>> | null;
}

/**
 * Delegation of the user's own mailbox to other people through JMAP Sharing: the delegate sees it
 * in the account switcher, and with `read-send` writes mail "as" the owner.
 */
export class SharingApi {
  constructor(
    private readonly client: JmapClient,
    readonly accountId: Id,
  ) {}

  /** The person with this address, or null when no such account exists. */
  async findPrincipal(email: string): Promise<Principal | null> {
    const batch = this.client.batch();
    const query = batch.call<QueryResponse>(
      'Principal/query',
      { accountId: this.accountId, filter: { email } },
      SHARING,
    );
    const principals = batch.call<GetResponse<{ id: Id; name: string; email: string }>>(
      'Principal/get',
      { accountId: this.accountId, '#ids': query.ref('/ids'), properties: ['name', 'email'] },
      SHARING,
    );
    await batch.send();
    const found = principals.result().list[0];
    return found ? { id: found.id, name: found.name, email: found.email } : null;
  }

  private async folders(): Promise<SharedFolder[]> {
    const result = await this.client.call<GetResponse<SharedFolder>>(
      'Mailbox/get',
      { accountId: this.accountId, ids: null, properties: ['id', 'shareWith'] },
      SHARING,
    );
    return result.list;
  }

  /** People the mailbox is shared with; access is read from the Inbox-wide rights of each person. */
  async delegates(): Promise<Delegate[]> {
    const folders = await this.folders();
    const rights = new Map<Id, Record<string, boolean>>();
    for (const folder of folders)
      for (const [principalId, granted] of Object.entries(folder.shareWith ?? {})) {
        const known = rights.get(principalId);
        rights.set(principalId, known?.['maySubmit'] ? known : granted);
      }
    if (rights.size === 0) return [];
    const result = await this.client.call<GetResponse<{ id: Id; name: string; email: string }>>(
      'Principal/get',
      { accountId: this.accountId, ids: [...rights.keys()], properties: ['name', 'email'] },
      SHARING,
    );
    return result.list.map((principal) => ({
      id: principal.id,
      name: principal.name,
      email: principal.email,
      access: rights.get(principal.id)?.['maySubmit'] ? 'read-send' : 'read',
    }));
  }

  /**
   * Gives a person the access on every folder, or withdraws it with `null`, and returns how many
   * folders changed. Folders created later do not inherit it; granting again covers them.
   */
  async share(principalId: Id, access: DelegateAccess | null): Promise<number> {
    const folders = await this.folders();
    if (folders.length === 0) return 0;
    const value = access === null ? null : DELEGATE_RIGHTS[access];
    const update = Object.fromEntries(
      folders.map((folder) => [folder.id, { [`shareWith/${principalId}`]: value }]),
    );
    const result = await this.client.call<SetResponse<SharedFolder>>(
      'Mailbox/set',
      { accountId: this.accountId, update },
      SHARING,
    );
    const failure = Object.values(result.notUpdated ?? {})[0];
    if (failure) throw new Error(`Sharing not changed: ${failure.type}`);
    return folders.length;
  }
}
