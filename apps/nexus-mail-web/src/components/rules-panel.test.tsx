// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/rules-panel.test.tsx
// Responsibility:   Implements rules-panel.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import { decodeRules, emptyRule, encodeRules, type Rule } from '@nexus-mail/domain';
import type { Mailbox } from '@nexus-mail/jmap-client';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { messages } from '../i18n/messages';
import { blankAction, RULES_SCRIPT, RulesPanel, withDay } from './rules-panel';
import { accessibilityViolations } from '../../../../tests/nexus-mail-client/setup/accessibility';

const t = messages('pl');
afterEach(cleanup);

const folders = [
  { id: 'a', name: 'Inbox', parentId: null, role: 'inbox', sortOrder: 0, isSubscribed: true },
  { id: 'n', name: 'Newsletters', parentId: null, role: null, sortOrder: 1, isSubscribed: true },
] as unknown as Mailbox[];

const boss: Rule = {
  ...emptyRule('Szef'),
  conditions: [{ field: 'from', operator: 'contains', value: 'szef@' }],
  actions: [{ type: 'flag' }],
};

describe('rule editor helpers', () => {
  it('makes an empty action of every kind', () => {
    expect(blankAction('move', 'Archive', '')).toEqual({ type: 'move', folder: 'Archive' });
    expect(blankAction('copy', 'Archive', '')).toEqual({ type: 'copy', folder: 'Archive' });
    expect(blankAction('label', '', '$label-x')).toEqual({ type: 'label', keyword: '$label-x' });
    expect(blankAction('forward', '', '')).toEqual({ type: 'forward', address: '' });
    expect(blankAction('reject', '', '')).toEqual({ type: 'reject', message: '' });
    expect(blankAction('vacation', '', '')).toEqual({ type: 'vacation', subject: '', text: '', days: 1 });
    expect(blankAction('discard', '', '')).toEqual({ type: 'discard' });
  });

  it('sets and clears the days a rule is in force', () => {
    const rule = withDay(emptyRule('x'), 'activeFrom', '2026-10-01');
    expect(rule.activeFrom).toBe('2026-10-01');
    expect(withDay(rule, 'activeFrom', '')).not.toHaveProperty('activeFrom');
  });
});

describe('rules editor', () => {
  it('has no axe violations (WCAG 2.2 AA) with an open rule', async () => {
    const view = render(
      <RulesPanel
        t={t}
        api={{ sieveScript: () => Promise.resolve(null), saveSieveScript: () => Promise.resolve() }}
        folders={folders}
        onClose={vi.fn()}
      />,
    );
    await screen.findByText(t.noRules);
    fireEvent.click(screen.getByRole('button', { name: t.addRule }));
    expect(await accessibilityViolations(view.container)).toEqual([]);
  }, 30_000);

  it('adds, edits and saves rules as the rules Sieve script', async () => {
    const saveSieveScript = vi.fn<(name: string, content: string) => Promise<void>>(() => Promise.resolve());
    const onClose = vi.fn();
    render(
      <RulesPanel
        t={t}
        api={{ sieveScript: () => Promise.resolve(null), saveSieveScript }}
        folders={folders}
        onClose={onClose}
      />,
    );
    expect(await screen.findByText(t.noRules)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: t.addRule }));
    fireEvent.click(screen.getByRole('button', { name: t.save }));
    expect(await screen.findByText(`${t.ruleInvalid} 1: ${t['ruleProblem_invalid-name']}`)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(t.ruleName), { target: { value: 'Newsletter' } });
    fireEvent.change(screen.getByLabelText(t.ruleField), { target: { value: 'subject' } });
    fireEvent.change(screen.getByLabelText(t.ruleMatch), { target: { value: 'is' } });
    fireEvent.change(screen.getByLabelText(t.ruleValue), { target: { value: 'Biuletyn' } });
    fireEvent.change(screen.getByLabelText(t.moveTo), { target: { value: 'Newsletters' } });
    fireEvent.click(screen.getByLabelText(t.stopRules));
    fireEvent.click(screen.getByRole('button', { name: t.save }));
    expect(await screen.findByText(t.saved)).toBeTruthy();
    const [name, content] = saveSieveScript.mock.calls[0]!;
    expect(name).toBe(RULES_SCRIPT);
    expect(decodeRules(content)).toEqual([
      {
        name: 'Newsletter',
        enabled: true,
        match: 'all',
        conditions: [{ field: 'subject', operator: 'is', value: 'Biuletyn' }],
        exceptions: [],
        actions: [{ type: 'move', folder: 'Newsletters' }],
        stop: true,
      },
    ]);

    fireEvent.change(screen.getByLabelText(t.ruleAction), { target: { value: 'forward' } });
    fireEvent.change(screen.getByLabelText(t.ruleForwardTo), { target: { value: 'kopia@example.com' } });
    saveSieveScript.mockRejectedValueOnce(new Error('invalidScript'));
    fireEvent.click(screen.getByRole('button', { name: t.save }));
    expect(await screen.findByText(t.saveFailed)).toBeTruthy();
    saveSieveScript.mockRejectedValueOnce('down');
    fireEvent.click(screen.getByRole('button', { name: t.save }));
    expect(await screen.findByText(t.saveFailed)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: `${t.delete}: Newsletter` }));
    expect(await screen.findByText(t.noRules)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: t.close }));
    expect(onClose).toHaveBeenCalled();
  });

  it('adds conditions, exceptions and actions and removes them again', async () => {
    render(
      <RulesPanel
        embedded
        t={t}
        api={{
          sieveScript: () => Promise.resolve({ id: 's', content: encodeRules([boss]) }),
          saveSieveScript: vi.fn(),
        }}
        folders={folders}
        categories={[{ id: 'pilne', name: 'Pilne', color: 'red' }]}
        onClose={vi.fn()}
      />,
    );
    await waitFor(() => {
      expect((screen.getByLabelText(t.ruleName) as HTMLInputElement).value).toBe('Szef');
    });
    fireEvent.click(screen.getByRole('button', { name: t.addCondition }));
    expect(screen.getAllByLabelText(t.ruleField)).toHaveLength(2);
    fireEvent.click(screen.getAllByRole('button', { name: t.removeCondition })[1]!);
    expect(screen.getAllByLabelText(t.ruleField)).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: t.addException }));
    expect(screen.getAllByLabelText(t.ruleField)).toHaveLength(2);
    fireEvent.change(screen.getAllByLabelText(t.ruleField)[1]!, { target: { value: 'header' } });
    expect(screen.getByLabelText(t.ruleHeaderName)).toBeTruthy();
    fireEvent.change(screen.getAllByLabelText(t.ruleMatch)[1]!, { target: { value: 'exists' } });
    expect(screen.getAllByLabelText(t.ruleValue)).toHaveLength(1);
    fireEvent.click(screen.getAllByLabelText(t.ruleNot)[0]!);

    fireEvent.click(screen.getByRole('button', { name: t.addAction }));
    const kinds = screen.getAllByLabelText(t.ruleAction);
    fireEvent.change(kinds[1]!, { target: { value: 'label' } });
    expect((screen.getByLabelText(t.categories) as HTMLSelectElement).value).toBe('$label-pilne');
    fireEvent.change(screen.getAllByLabelText(t.ruleAction)[1]!, { target: { value: 'vacation' } });
    fireEvent.change(screen.getByLabelText(t.vacationText), { target: { value: 'Odpowiem później' } });
    fireEvent.change(screen.getAllByLabelText(t.ruleAction)[1]!, { target: { value: 'reject' } });
    fireEvent.change(screen.getByLabelText(t.ruleRejectMessage), { target: { value: 'Nie' } });
    fireEvent.click(screen.getAllByRole('button', { name: t.removeAction })[1]!);
    expect(screen.getAllByLabelText(t.ruleAction)).toHaveLength(1);
    fireEvent.change(screen.getByLabelText(t.ruleActiveFrom), { target: { value: '2026-10-01' } });
    expect((screen.getByLabelText(t.ruleActiveFrom) as HTMLInputElement).value).toBe('2026-10-01');
    fireEvent.change(screen.getByLabelText(t.ruleActiveTo), { target: { value: '2026-10-31' } });
  });

  it('orders the rules, switches them off and shows which would act on a sample', async () => {
    const saveSieveScript = vi.fn<(name: string, content: string) => Promise<void>>(() => Promise.resolve());
    const second: Rule = {
      ...boss,
      name: 'Druga',
      conditions: [{ field: 'subject', operator: 'contains', value: 'faktura' }],
    };
    render(
      <RulesPanel
        t={t}
        api={{
          sieveScript: () => Promise.resolve({ id: 's', content: encodeRules([boss, second]) }),
          saveSieveScript,
        }}
        folders={[]}
        onClose={vi.fn()}
      />,
    );
    await waitFor(() => {
      expect(screen.getAllByLabelText(t.ruleName)).toHaveLength(2);
    });
    expect(screen.getByText(t.ruleTestNone)).toBeTruthy();
    fireEvent.change(screen.getByLabelText(t.from), { target: { value: 'szef@example.com' } });
    expect(screen.getByText(`${t.ruleTestMatches}: Szef`)).toBeTruthy();
    fireEvent.change(screen.getByLabelText(t.subject), { target: { value: 'Faktura 5' } });
    expect(screen.getByText(`${t.ruleTestMatches}: Szef, Druga`)).toBeTruthy();
    fireEvent.click(screen.getAllByLabelText(t.ruleEnabled)[0]!);
    expect(screen.getByText(`${t.ruleTestMatches}: Druga`)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: `${t.moveDown}: Szef` }));
    fireEvent.click(screen.getByRole('button', { name: `${t.moveUp}: Szef` }));
    fireEvent.click(screen.getByRole('button', { name: `${t.moveUp}: Druga` }));
    fireEvent.click(screen.getByRole('button', { name: t.save }));
    expect(await screen.findByText(t.saved)).toBeTruthy();
    expect(decodeRules(saveSieveScript.mock.calls[0]![1]).map((rule) => [rule.name, rule.enabled])).toEqual([
      ['Druga', true],
      ['Szef', false],
    ]);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
