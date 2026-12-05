// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/vacation-panel.test.tsx
// Responsibility:   Implements vacation-panel.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import {
  decodeRules,
  emptyRule,
  encodeRules,
  isManagedVacation,
  splitVacationRules,
} from '@nexus-mail/domain';
import type { VacationResponse } from '@nexus-mail/jmap-client';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { messages } from '../i18n/messages';
import { RULES_SCRIPT } from './rules-panel';
import { fromLocalInput, toLocalInput, VacationPanel } from './vacation-panel';

const t = messages('pl');

afterEach(cleanup);

function api(current: VacationResponse | undefined, script: string | null = null) {
  const saveSieveScript = vi.fn<(name: string, content: string) => Promise<void>>(() => Promise.resolve());
  const setVacation = vi.fn<(patch: Partial<VacationResponse>) => Promise<void>>(() => Promise.resolve());
  return {
    saveSieveScript,
    setVacation,
    api: {
      vacation: () => Promise.resolve(current),
      setVacation,
      sieveScript: () => Promise.resolve(script === null ? null : { id: 's', content: script }),
      saveSieveScript,
    },
  };
}

describe('automatic reply', () => {
  it('converts between UTC dates and local date-time inputs', () => {
    expect(toLocalInput(null)).toBe('');
    expect(fromLocalInput('')).toBeNull();
    const local = toLocalInput('2026-10-01T08:00:00Z');
    expect(fromLocalInput(local)).toBe('2026-10-01T08:00:00Z');
  });

  it('edits and saves the reply, reporting failures', async () => {
    const fake = api(undefined);
    const onClose = vi.fn();
    render(<VacationPanel t={t} api={fake.api} ownDomain="example.com" onClose={onClose} />);
    fireEvent.click(await screen.findByLabelText(t.vacationOn));
    fireEvent.change(screen.getByLabelText(t.vacationFrom), { target: { value: '2026-10-01T09:00' } });
    fireEvent.change(screen.getByLabelText(t.vacationTo), { target: { value: '' } });
    fireEvent.change(screen.getByLabelText(t.subject), { target: { value: 'Urlop' } });
    fireEvent.change(screen.getByLabelText(t.vacationText), { target: { value: 'Wracam 10 października.' } });
    fireEvent.click(screen.getByRole('button', { name: t.save }));
    expect(await screen.findByText(t.saved)).toBeTruthy();
    expect(fake.setVacation.mock.calls[0]?.[0]).toMatchObject({
      isEnabled: true,
      fromDate: fromLocalInput('2026-10-01T09:00'),
      toDate: null,
      subject: 'Urlop',
      textBody: 'Wracam 10 października.',
    });
    fireEvent.change(screen.getByLabelText(t.subject), { target: { value: '' } });
    fireEvent.change(screen.getByLabelText(t.vacationText), { target: { value: '' } });
    fake.setVacation.mockRejectedValueOnce(new Error('refused'));
    fireEvent.click(screen.getByRole('button', { name: t.save }));
    expect(await screen.findByText(t.saveFailed)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: t.close }));
    expect(onClose).toHaveBeenCalled();
  });

  it('shows the current reply of the account', async () => {
    const current: VacationResponse = {
      id: 'singleton',
      isEnabled: true,
      fromDate: null,
      toDate: '2026-10-10T00:00:00Z',
      subject: 'Poza biurem',
      textBody: 'Odpiszę po powrocie.',
      htmlBody: null,
    };
    render(<VacationPanel t={t} api={api(current).api} ownDomain="example.com" onClose={vi.fn()} />);
    await waitFor(() => {
      expect((screen.getByLabelText(t.subject) as HTMLInputElement).value).toBe('Poza biurem');
    });
    expect((screen.getByLabelText(t.vacationOn) as HTMLInputElement).checked).toBe(true);
  });

  it('answers the own domain and everybody else differently through two rules, keeping other rules', async () => {
    const other = { ...emptyRule('Inna'), actions: [{ type: 'flag' as const }] };
    const fake = api(undefined, encodeRules([other]));
    render(<VacationPanel embedded t={t} api={fake.api} ownDomain="example.com" onClose={vi.fn()} />);
    fireEvent.click(await screen.findByLabelText(t.vacationOn));
    fireEvent.change(screen.getByLabelText(t.subject), { target: { value: 'Urlop' } });
    fireEvent.click(screen.getByLabelText(t.vacationSplit));
    fireEvent.change(screen.getByLabelText(t.vacationInternalText), {
      target: { value: 'Zadzwoń do mnie.' },
    });
    fireEvent.change(screen.getByLabelText(t.vacationExternalText), {
      target: { value: 'Wracam w poniedziałek.' },
    });
    fireEvent.click(screen.getByRole('button', { name: t.save }));
    expect(await screen.findByText(t.saved)).toBeTruthy();
    const [name, content] = fake.saveSieveScript.mock.calls[0]!;
    expect(name).toBe(RULES_SCRIPT);
    const rules = decodeRules(content);
    expect(rules.filter(isManagedVacation).map((rule) => rule.name)).toEqual([
      t.vacationInternal,
      t.vacationExternal,
    ]);
    expect(rules.filter((rule) => !isManagedVacation(rule)).map((rule) => rule.name)).toEqual(['Inna']);
    expect(content).toContain('vacation :days 1 :subject "Urlop" "Zadzwoń do mnie."');
    expect(fake.setVacation.mock.calls[0]?.[0]).toMatchObject({ isEnabled: false, textBody: null });
  });

  it('opens the split reply that is stored in the rules', async () => {
    const stored = splitVacationRules({
      subject: 'Urlop',
      internalText: 'Wewnętrzna',
      externalText: 'Zewnętrzna',
      ownDomain: 'example.com',
      names: ['a', 'b'],
    });
    render(
      <VacationPanel
        t={t}
        api={api(undefined, encodeRules(stored)).api}
        ownDomain="example.com"
        onClose={vi.fn()}
      />,
    );
    await waitFor(() => {
      expect((screen.getByLabelText(t.vacationInternalText) as HTMLTextAreaElement).value).toBe('Wewnętrzna');
    });
    expect((screen.getByLabelText(t.vacationExternalText) as HTMLTextAreaElement).value).toBe('Zewnętrzna');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
