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
