// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/crypto/search.ts
// Responsibility:   Implements search.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { EmailFilterCondition, Filter } from '@nexus-mail/jmap-client';
import type { Store } from '@nexus-mail/sync';

/** The longest text kept per message: enough to find a message by what it says, not a second copy of it. */
const LIMIT = 20_000;

const normalize = (text: string): string =>
  text
    .toLowerCase()
    .normalize('NFKC')
    .replace(/\s+/g, ' ')
    .trim();

/**
 * The search over encrypted messages (ADR-0096). The server cannot read their content, so a search it answers
 * finds them by subject and sender only. What the person opened on this device is remembered here, in the local
 * copy (sealed at rest on the computer and the phone), and a search adds the messages whose opened text matches.
 * Nothing leaves the device and nothing is indexed that the person did not open.
 */
export class ProtectedIndex {
  constructor(private readonly store: Pick<Store, 'get' | 'put' | 'remove' | 'all' | 'clear'>) {}

  /** Remembers the text of a message after it was opened. */
  async note(emailId: string, text: string): Promise<void> {
    const kept = normalize(text).slice(0, LIMIT);
    if (kept === '') return;
    await this.store.put('ProtectedText', [{ id: emailId, text: kept }]);
  }

  async remove(ids: readonly string[]): Promise<void> {
    if (ids.length > 0) await this.store.remove('ProtectedText', ids);
  }

  /** Ids of the messages whose opened text holds every word of the query. */
  async match(query: string): Promise<string[]> {
    const words = normalize(query).split(' ').filter(Boolean);
    if (words.length === 0) return [];
    const all = await this.store.all('ProtectedText');
    return all
      .filter((entry) => {
        const text = entry['text'];
        return typeof text === 'string' && words.every((word) => text.includes(word));
      })
      .map((entry) => entry.id);
  }

  /** Forgets everything remembered (sign-out, "delete offline data"). */
  async clear(): Promise<void> {
    await this.store.clear('ProtectedText');
  }
}

/** Free text of a filter (`text` or `body`), the words the person typed; null when the filter has none. */
export function freeTextOf(filter: Filter<EmailFilterCondition> | null | undefined): string | null {
  if (!filter) return null;
  if ('operator' in filter) {
    if (filter.operator === 'NOT') return null;
    const found = filter.conditions.map(freeTextOf).filter((text): text is string => text !== null);
    return found.length > 0 ? found.join(' ') : null;
  }
  return [filter.text, filter.body].filter((text): text is string => Boolean(text)).join(' ') || null;
}

/** The filter without its free text: what remains is applied to the messages found in the local index. */
export function withoutFreeText(filter: Filter<EmailFilterCondition>): Filter<EmailFilterCondition> | null {
  if ('operator' in filter) {
    const kept = filter.conditions
      .map(withoutFreeText)
      .filter((inner): inner is Filter<EmailFilterCondition> => inner !== null);
    return kept.length > 0 ? { ...filter, conditions: kept } : null;
  }
  const { text: _text, body: _body, ...rest } = filter;
  return Object.keys(rest).length > 0 ? rest : null;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
