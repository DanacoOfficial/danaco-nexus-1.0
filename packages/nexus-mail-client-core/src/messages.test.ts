// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/messages.test.ts
// Responsibility:   Implements messages.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from 'vitest';
import { clientCatalogs, clientEn, clientPl, createClientTranslator, uiLabels } from './messages.js';

describe('client catalog', () => {
  it('translates every key to English', () => {
    expect(Object.keys(clientEn).sort()).toEqual(Object.keys(clientPl).sort());
  });

  it('keeps the shared texts next to the client ones', () => {
    const pl = createClientTranslator('pl', 'UTC');
    expect(pl.t('actions.send')).toBe('Wyślij');
    expect(pl.t('signin.action')).toBe('Zaloguj się kontem Nexus');
    expect(createClientTranslator('en', 'UTC').t('folders.inbox')).toBe('Inbox');
  });

  it('declines the plural messages of the client by number', () => {
    const pl = createClientTranslator('pl', 'UTC');
    expect(pl.t('mail.selectedCount', { count: 1 })).toBe('Zaznaczono 1 wiadomość');
    expect(pl.t('mail.selectedCount', { count: 3 })).toBe('Zaznaczono 3 wiadomości');
    expect(pl.t('mail.newMessages', { count: 5 })).toBe('Masz 5 nowych wiadomości.');
  });

  it('has no key that exists in both the shared and the client catalog', () => {
    const shared = new Set(Object.keys(clientCatalogs.pl).filter((key) => !(key in clientPl)));
    expect(Object.keys(clientPl).filter((key) => shared.has(key))).toEqual([]);
  });

  it('words the component labels from the same catalog', () => {
    const labels = uiLabels(createClientTranslator('pl', 'UTC'));
    expect(labels.assistant.send).toBe('Wyślij');
    expect(labels.messageList.noSubject).toBe('(bez tematu)');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
