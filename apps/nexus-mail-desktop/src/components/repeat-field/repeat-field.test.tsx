// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/components/repeat-field/repeat-field.test.tsx
// Responsibility:   Implements repeat-field.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import { presetRule } from '@nexus-mail/domain';
import type { RecurrenceRule } from '@nexus-mail/jmap-client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, control, enter, has, render, t } from '../../test-support/dom.js';
import { RepeatField } from './repeat-field.js';

const START = '2026-11-06T10:00';
const weekly = presetRule('weekly')!;

afterEach(async () => {
  await cleanup();
});

describe('repeat field', () => {
  it('offers the common cases and hides the details while the event does not repeat', async () => {
    await render(<RepeatField start={START} value={null} onChange={vi.fn()} />);
    const options = [...(control(t('calendar.repeat')) as HTMLSelectElement).options].map((option) => option.text);
    expect(options).toEqual([
      t('calendar.repeatNone'),
      t('calendar.repeatDaily'),
      t('repeat.weekdays'),
      t('calendar.repeatWeekly'),
      t('calendar.repeatMonthly'),
      t('calendar.repeatYearly'),
    ]);
    expect(has(t('repeat.every'))).toBe(false);
  });

  it('turns a common case into a rule and back into none', async () => {
    const onChange = vi.fn();
    await render(<RepeatField start={START} value={null} onChange={onChange} />);
    await enter(control(t('calendar.repeat')), 'weekly');
    expect(onChange).toHaveBeenLastCalledWith(presetRule('weekly'));
    await enter(control(t('calendar.repeat')), 'none');
    expect(onChange).toHaveBeenLastCalledWith(presetRule('none'));
  });

  it('shows a rule it cannot show as custom and keeps it when the person does not change it', async () => {
    const custom: RecurrenceRule = { frequency: 'monthly', byDay: [{ day: 'mo', nthOfPeriod: 2 }] } as RecurrenceRule;
    const onChange = vi.fn();
    await render(<RepeatField start={START} value={custom} onChange={onChange} />);
    const select = control(t('calendar.repeat')) as HTMLSelectElement;
    expect([...select.options].map((option) => option.value)).toContain('custom');
    expect(select.value).toBe('custom');
    await enter(select, 'custom');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('changes how often the event repeats, never below one', async () => {
    const onChange = vi.fn();
    await render(<RepeatField start={START} value={{ ...weekly, interval: 3 }} onChange={onChange} />);
    expect((control(t('repeat.every')) as HTMLInputElement).value).toBe('3');
    await enter(control(t('repeat.every')), '2.7');
    expect(onChange).toHaveBeenLastCalledWith({ ...weekly, interval: 2 });
    await enter(control(t('repeat.every')), '1');
    expect(onChange).toHaveBeenLastCalledWith(weekly);
    await enter(control(t('repeat.every')), '0');
    expect(onChange).toHaveBeenLastCalledWith(weekly);
    await enter(control(t('repeat.every')), 'abc');
    expect(onChange).toHaveBeenLastCalledWith(weekly);
  });

  it('shows one every time when the rule has no interval', async () => {
    await render(<RepeatField start={START} value={weekly} onChange={vi.fn()} />);
    expect((control(t('repeat.every')) as HTMLInputElement).value).toBe('1');
  });

  it('lets the series end on a day, after a number of times, or never', async () => {
    const onChange = vi.fn();
    await render(<RepeatField start={START} value={{ ...weekly, count: 5 }} onChange={onChange} />);
    expect((control(t('repeat.ends')) as HTMLSelectElement).value).toBe('count');
    await enter(control(t('repeat.ends')), 'until');
    expect(onChange).toHaveBeenLastCalledWith({ ...weekly, until: '2026-11-06T23:59:59' });
    await enter(control(t('repeat.ends')), 'never');
    expect(onChange).toHaveBeenLastCalledWith(weekly);
    await enter(control(t('repeat.ends')), 'count');
    expect(onChange).toHaveBeenLastCalledWith({ ...weekly, count: 10 });
  });

  it('changes the last day and the number of times, and keeps the old value for an empty entry', async () => {
    const onChange = vi.fn();
    await render(<RepeatField start={START} value={{ ...weekly, until: '2026-12-01T23:59:59' }} onChange={onChange} />);
    expect((control(t('repeat.until')) as HTMLInputElement).value).toBe('2026-12-01');
    await enter(control(t('repeat.until')), '2026-12-24');
    expect(onChange).toHaveBeenLastCalledWith({ ...weekly, until: '2026-12-24T23:59:59' });
    onChange.mockClear();
    await enter(control(t('repeat.until')), '');
    expect(onChange).not.toHaveBeenCalled();
    await cleanup();
    await render(<RepeatField start={START} value={{ ...weekly, count: 4 }} onChange={onChange} />);
    await enter(control(t('repeat.count')), '12');
    expect(onChange).toHaveBeenLastCalledWith({ ...weekly, count: 12 });
    await enter(control(t('repeat.count')), '0');
    expect(onChange).toHaveBeenLastCalledWith({ ...weekly, count: 1 });
  });

  it('shows an open-ended rule without a last day or a count', async () => {
    await render(<RepeatField start={START} value={weekly} onChange={vi.fn()} />);
    expect(has(t('repeat.until'))).toBe(false);
    expect(has(t('repeat.count'))).toBe(false);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
