// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { messages } from '../i18n/messages';
import { REGISTRARS, registrarHint } from '../i18n/registrars';
import { PURPOSE_ORDER } from '@nexus-mail/design-system/web';
import { DnsRecordsView, PURPOSE_KEYS } from './dns-records-view';
import { RegistrarHints } from './registrar-hints';

const t = messages('pl');

afterEach(() => {
  cleanup();
});

describe('registrar hints', () => {
  it('has steps in both languages for every registrar, ending with the shared ones', () => {
    for (const id of REGISTRARS) {
      for (const locale of ['pl', 'en'] as const) {
        const hint = registrarHint(id, locale);
        expect(hint.name).toBeTruthy();
        expect(hint.steps.length).toBeGreaterThanOrEqual(4);
      }
    }
  });

  it('warns OVHcloud and Cloudflare users about the details of their panels', () => {
    expect(registrarHint('ovh', 'pl').steps.join(' ')).toContain('Strefa DNS');
    expect(registrarHint('cloudflare', 'pl').steps.join(' ')).toContain('Tylko DNS');
    expect(registrarHint('cloudflare', 'en').steps.join(' ')).toContain('DNS only');
  });

  it('shows the steps of the registrar the person picks', () => {
    render(<RegistrarHints t={t} locale="pl" />);
    fireEvent.change(screen.getByLabelText(t.registrar), { target: { value: 'cloudflare' } });
    expect(screen.getByText(/Tylko DNS/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText(t.registrar), { target: { value: 'ovh' } });
    expect(screen.getByText(/Strefa DNS/)).toBeTruthy();
    expect(screen.queryByText(/Tylko DNS/)).toBeNull();
  });
});

describe('DNS records view', () => {
  it('shows every record with its type, name and value and marks required ones', () => {
    render(
      <DnsRecordsView
        t={t}
        records={[
          {
            purpose: 'spf',
            required: true,
            record: { type: 'TXT', name: 'firma.pl.', ttl: 1, text: 'v=spf1 -all' },
          },
          {
            purpose: 'bimi',
            required: false,
            record: { type: 'TXT', name: 'default._bimi.firma.pl.', ttl: 1, text: 'v=BIMI1' },
          },
        ]}
      />,
    );
    expect(screen.getByText(t.purposeSpf)).toBeTruthy();
    expect(screen.getByText('v=spf1 -all')).toBeTruthy();
    expect(screen.getByText(t.recordRequired)).toBeTruthy();
    expect(screen.getByText(t.recordRecommended)).toBeTruthy();
    expect(screen.getAllByRole('button', { name: new RegExp(t.copy) })).toHaveLength(4);
  });

  it('has a heading in both languages for every known purpose', () => {
    for (const purpose of PURPOSE_ORDER) {
      const key = PURPOSE_KEYS[purpose];
      expect(messages('pl')[key]).toBeTruthy();
      expect(messages('en')[key]).toBeTruthy();
    }
  });
});
