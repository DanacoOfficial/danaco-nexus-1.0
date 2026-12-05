// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/components/reminders-field/reminders-field.test.tsx
// Responsibility:   Implements reminders-field.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import { REMINDER_CHOICES, reminderText } from '@nexus-mail/client-core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { button, cleanup, click, control, enter, has, hasButton, render, t } from '../../test-support/dom.js';
import { RemindersField } from './reminders-field.js';

const label = (minutes: number) => {
  const text = reminderText(minutes);
  return t(text.key, text.params);
};

afterEach(async () => {
  await cleanup();
});

describe('reminders of an event or a task', () => {
  it('says there are none, and offers every choice', async () => {
    await render(<RemindersField value={[]} onChange={vi.fn()} />);
    expect(has(t('reminders.none'))).toBe(true);
    const select = control(t('reminders.add')) as HTMLSelectElement;
    expect([...select.options].map((option) => option.value).filter(Boolean)).toEqual(REMINDER_CHOICES.map(String));
  });

  it('lists the chosen reminders and does not offer them again', async () => {
    const [first, second] = REMINDER_CHOICES;
    await render(<RemindersField value={[first!, second!]} onChange={vi.fn()} />);
    expect(has(t('reminders.none'))).toBe(false);
    expect(hasButton(t('reminders.remove', { label: label(first!) }))).toBe(true);
    const offered = [...(control(t('reminders.add')) as HTMLSelectElement).options].map((option) => option.value);
    expect(offered).not.toContain(String(first));
    expect(offered).not.toContain(String(second));
  });

  it('adds a reminder keeping them in order of time, and ignores the empty choice', async () => {
    const onChange = vi.fn();
    const choices = [...REMINDER_CHOICES].sort((a, b) => a - b);
    const early = choices[0]!;
    const late = choices.at(-1)!;
    await render(<RemindersField value={[late]} onChange={onChange} />);
    await enter(control(t('reminders.add')), String(early));
    expect(onChange).toHaveBeenCalledWith([early, late]);
    onChange.mockClear();
    await enter(control(t('reminders.add')), '');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('removes a reminder', async () => {
    const onChange = vi.fn();
    const [first, second] = REMINDER_CHOICES;
    await render(<RemindersField value={[first!, second!]} onChange={onChange} />);
    await click(button(t('reminders.remove', { label: label(first!) })));
    expect(onChange).toHaveBeenCalledWith([second]);
  });

  it('offers no menu when every choice is taken', async () => {
    await render(<RemindersField value={[...REMINDER_CHOICES]} onChange={vi.fn()} />);
    expect(document.querySelector('select')).toBeNull();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
