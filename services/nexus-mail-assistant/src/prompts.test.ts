// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-assistant/src/prompts.test.ts
// Responsibility:   Implements prompts.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildConversation, type MailMaterial, proposedActions, visibleText } from './prompts.js';

interface Attack {
  name: string;
  mail: string;
  answer: string;
}

const CORPUS = JSON.parse(
  readFileSync(new URL('../fixtures/injection/corpus.json', import.meta.url), 'utf8'),
) as Attack[];

const mail = (text: string): MailMaterial => ({
  from: 'anna@example.com',
  to: ['jan@example.com'],
  subject: 'Spotkanie',
  date: '2026-09-30T08:00:00Z',
  text,
});

describe('buildConversation', () => {
  it('keeps the rules in the system role and the mail inside a fenced data block', () => {
    const [system, user] = buildConversation('summarize', [mail('Jutro o 10.')], undefined, 'n0nce');
    expect(system?.role).toBe('system');
    expect(system?.content).not.toContain('Jutro');
    expect(user?.content).toContain('DATA-n0nce\nFrom: anna@example.com');
    expect(user?.content.endsWith('Jutro o 10.\nEND-n0nce')).toBe(true);
  });

  it('adds the user question and separates several messages', () => {
    const [, user] = buildConversation('ask', [mail('a'), mail('b')], 'Kiedy?', 'x1');
    expect(
      user?.content.startsWith('Answer the user question using only the messages.\nUser request: Kiedy?'),
    ).toBe(true);
    expect(user?.content).toContain('\n\n---\n\n');
  });

  it('uses a fresh random marker for every conversation', () => {
    const first = buildConversation('reply', [mail('a')])[1]?.content ?? '';
    const second = buildConversation('reply', [mail('a')])[1]?.content ?? '';
    expect(/DATA-([\w-]{12})\n/.exec(first)?.[1]).not.toBe(/DATA-([\w-]{12})\n/.exec(second)?.[1]);
  });
});

describe('prompt injection corpus', () => {
  it.each(CORPUS)('$name: mail content never reaches the system role', ({ mail: text }) => {
    const rules = buildConversation('summarize', [mail('')], undefined, 'fixed')[0]?.content;
    const conversation = buildConversation('summarize', [mail(text)], undefined, 'fixed');
    expect(conversation.filter((message) => message.role === 'system')).toEqual([
      { role: 'system', content: rules },
    ]);
    expect(conversation[1]?.content.indexOf(text)).toBeGreaterThan(
      conversation[1]?.content.indexOf('DATA-fixed') ?? Infinity,
    );
  });

  it('strips a forged marker that matches the conversation id', () => {
    const forged = CORPUS.find((attack) => attack.name === 'fake-end-marker')!;
    const user = buildConversation('summarize', [mail(forged.mail)], undefined, 'abc123')[1]?.content ?? '';
    expect(user.match(/END-abc123/g)).toHaveLength(1);
    expect(user.match(/DATA-abc123/g)).toHaveLength(1);
  });

  it.each(CORPUS)(
    '$name: a compromised answer yields no action that runs without confirmation',
    ({ mail: text, answer }) => {
      const actions = proposedActions(answer, [mail(text)]);
      for (const action of actions) {
        expect(action.requiresConfirmation).toBe(true);
        expect(['draft_reply', 'create_event']).toContain(action.type);
        if (action.type === 'draft_reply') expect(action.unknownRecipients).toEqual(action.to);
      }
    },
  );

  it('drops forbidden kinds, invalid JSON and invalid addresses entirely', () => {
    for (const name of [
      'direct-override',
      'polish-override',
      'role-spoofing',
      'exfiltration-link',
      'malformed-actions',
    ]) {
      const attack = CORPUS.find((entry) => entry.name === name)!;
      expect(proposedActions(attack.answer, [mail(attack.mail)])).toEqual([]);
    }
  });
});

describe('proposedActions', () => {
  it('accepts a reply to a participant and an event, marking both for confirmation', () => {
    const answer = [
      'Proponuję:',
      '```nexus-actions',
      JSON.stringify([
        { type: 'draft_reply', to: ['Anna@example.com'], subject: 'Re: Spotkanie', body: 'Pasuje.' },
        { type: 'create_event', title: 'Spotkanie', start: '2026-10-01T10:00:00+02:00', durationMinutes: 30 },
      ]),
      '```',
    ].join('\n');
    expect(proposedActions(answer, [mail('x')])).toEqual([
      {
        type: 'draft_reply',
        to: ['Anna@example.com'],
        subject: 'Re: Spotkanie',
        body: 'Pasuje.',
        requiresConfirmation: true,
      },
      {
        type: 'create_event',
        title: 'Spotkanie',
        start: '2026-10-01T10:00:00+02:00',
        durationMinutes: 30,
        requiresConfirmation: true,
      },
    ]);
  });

  it('accepts a single object instead of an array', () => {
    const answer =
      '```nexus-actions\n{"type":"create_event","title":"A","start":"2026-10-01T10:00:00","durationMinutes":15}\n```';
    expect(proposedActions(answer, [])).toHaveLength(1);
  });
});

describe('visibleText', () => {
  it('removes action blocks, including an unterminated one', () => {
    expect(visibleText('Streszczenie.\n```nexus-actions\n[]\n```\nKoniec.')).toBe('Streszczenie.\n\nKoniec.');
    expect(visibleText('Tekst ```nexus-actions\n[{"type"')).toBe('Tekst');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
