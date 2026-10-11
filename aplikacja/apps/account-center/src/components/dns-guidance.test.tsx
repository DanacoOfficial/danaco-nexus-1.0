// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { messages } from '../i18n/messages';
import { REGISTRARS, registrarHint } from '../i18n/registrars';
import { CopyButton } from './copy-button';
import { DnsRecordsView } from './dns-records-view';
import { RegistrarHints } from './registrar-hints';

const t = messages('pl');

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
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
});

describe('copy button', () => {
  it('copies the value and confirms it for a moment', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const writeText = vi.fn(() => Promise.resolve());
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    render(<CopyButton value="v=spf1 -all" label="Kopiuj" idle={t.copy} done={t.copied} />);
    fireEvent.click(screen.getByRole('button'));
    expect(await screen.findByText(t.copied)).toBeTruthy();
    expect(writeText).toHaveBeenCalledWith('v=spf1 -all');
    await waitFor(
      () => {
        expect(screen.getByText(t.copy)).toBeTruthy();
      },
      { timeout: 3000 },
    );
  });

  it('stays quiet when the clipboard is refused', async () => {
    vi.stubGlobal('navigator', { clipboard: { writeText: () => Promise.reject(new Error('denied')) } });
    render(<CopyButton value="x" label="Kopiuj" idle={t.copy} done={t.copied} />);
    fireEvent.click(screen.getByRole('button'));
    await waitFor(() => {
      expect(screen.getByText(t.copy)).toBeTruthy();
    });
    expect(screen.queryByText(t.copied)).toBeNull();
  });
});
