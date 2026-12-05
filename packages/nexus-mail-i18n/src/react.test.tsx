// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-i18n/src/react.test.tsx
// Responsibility:   Implements react.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { I18nProvider, createI18nBindings, useI18n } from './react.js';
import { createDefaultTranslator, createTranslator } from './translator.js';

afterEach(cleanup);

function Unread({ count }: { count: number }) {
  const { t } = useI18n();
  return <p>{t('mail.unreadCount', { count })}</p>;
}

describe('I18nProvider', () => {
  it('gives components the translator of the language', () => {
    render(
      <I18nProvider translator={createDefaultTranslator('pl')}>
        <Unread count={3} />
      </I18nProvider>,
    );
    expect(screen.getByText('3 nieprzeczytane wiadomości')).toBeTruthy();
  });

  it('switches language with the translator', () => {
    const { rerender } = render(
      <I18nProvider translator={createDefaultTranslator('pl')}>
        <Unread count={1} />
      </I18nProvider>,
    );
    rerender(
      <I18nProvider translator={createDefaultTranslator('en')}>
        <Unread count={1} />
      </I18nProvider>,
    );
    expect(screen.getByText('1 unread message')).toBeTruthy();
  });

  it('requires a provider', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(() => render(<Unread count={1} />)).toThrow('useI18n must be used inside <I18nProvider>');
    error.mockRestore();
  });
});

describe('createI18nBindings', () => {
  it('keeps the keys of an extended catalog', () => {
    const bindings = createI18nBindings<'moj.klucz'>();
    const translator = createTranslator<'moj.klucz'>({
      locale: 'pl',
      catalogs: { pl: { 'moj.klucz': 'Mój tekst' }, en: { 'moj.klucz': 'My text' } },
    });
    function Probe() {
      return <p>{bindings.useI18n().t('moj.klucz')}</p>;
    }
    render(
      <bindings.I18nProvider translator={translator}>
        <Probe />
      </bindings.I18nProvider>,
    );
    expect(screen.getByText('Mój tekst')).toBeTruthy();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
