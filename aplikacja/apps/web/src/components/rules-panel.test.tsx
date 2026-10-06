// @vitest-environment jsdom
import { decodeRules, encodeRules, type Rule } from '@nexus-mail/domain';
import type { Mailbox } from '@nexus-mail/jmap-client';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { messages } from '../i18n/messages';
import { RULES_SCRIPT, RulesPanel, withAction } from './rules-panel';

const t = messages('pl');
afterEach(cleanup);

const folders = [
  { id: 'a', name: 'Inbox' },
  { id: 'n', name: 'Newsletters' },
] as unknown as Mailbox[];

describe('rules editor', () => {
  it('builds one action per rule', () => {
    const rule: Rule = { name: 'x', field: 'from', match: 'is', value: 'a', actions: [], stop: false };
    expect(withAction(rule, 'move', 'Archive').actions).toEqual([{ type: 'move', folder: 'Archive' }]);
    expect(withAction(rule, 'forward', 'a@b.pl').actions).toEqual([{ type: 'forward', address: 'a@b.pl' }]);
    expect(withAction(rule, 'discard', '').actions).toEqual([{ type: 'discard' }]);
  });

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
    expect(await screen.findByText(`${t.ruleInvalid} 1`)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(t.ruleName), { target: { value: 'Newsletter' } });
    fireEvent.change(screen.getByLabelText(t.ruleField), { target: { value: 'subject' } });
    fireEvent.change(screen.getByLabelText(t.ruleMatch), { target: { value: 'is' } });
    fireEvent.change(screen.getByLabelText(t.ruleValue), { target: { value: 'Biuletyn' } });
    fireEvent.change(screen.getByLabelText(t.folders), { target: { value: 'Newsletters' } });
    fireEvent.click(screen.getByLabelText(t.stopRules));
    fireEvent.click(screen.getByRole('button', { name: t.save }));
    expect(await screen.findByText(t.saved)).toBeTruthy();
    const [name, content] = saveSieveScript.mock.calls[0]!;
    expect(name).toBe(RULES_SCRIPT);
    expect(decodeRules(content)).toEqual([
      {
        name: 'Newsletter',
        field: 'subject',
        match: 'is',
        value: 'Biuletyn',
        actions: [{ type: 'move', folder: 'Newsletters' }],
        stop: true,
      },
    ]);

    fireEvent.change(screen.getByLabelText(t.ruleAction), { target: { value: 'forward' } });
    fireEvent.change(screen.getByLabelText(t.to), { target: { value: 'kopia@example.com' } });
    saveSieveScript.mockRejectedValueOnce(new Error('invalidScript'));
    fireEvent.click(screen.getByRole('button', { name: t.save }));
    expect(await screen.findByText(`${t.saveFailed} invalidScript`)).toBeTruthy();
    saveSieveScript.mockRejectedValueOnce('down');
    fireEvent.click(screen.getByRole('button', { name: t.save }));
    expect(await screen.findByText(t.saveFailed)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(t.ruleAction), { target: { value: 'flag' } });
    fireEvent.click(screen.getByRole('button', { name: t.delete }));
    expect(await screen.findByText(t.noRules)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: t.close }));
    expect(onClose).toHaveBeenCalled();
  });

  it('shows the stored rules and works without folders', async () => {
    const stored: Rule = {
      name: 'Szef',
      field: 'from',
      match: 'contains',
      value: 'szef@',
      actions: [{ type: 'flag' }],
      stop: false,
    };
    const empty: Rule = { ...stored, name: 'Pusta', actions: [] };
    render(
      <RulesPanel
        t={t}
        api={{
          sieveScript: () => Promise.resolve({ id: 's', content: encodeRules([stored, empty]) }),
          saveSieveScript: vi.fn(),
        }}
        folders={[]}
        onClose={vi.fn()}
      />,
    );
    await waitFor(() => {
      expect((screen.getAllByLabelText(t.ruleName)[0] as HTMLInputElement).value).toBe('Szef');
    });
    expect((screen.getAllByLabelText(t.ruleAction)[1] as HTMLSelectElement).value).toBe('move');
    fireEvent.click(screen.getByRole('button', { name: t.addRule }));
    expect(screen.getAllByLabelText(t.ruleName)).toHaveLength(3);
  });
});
