// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/webui/test/access-blocked.test.ts
// Responsibility:   Implements access-blocked.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import '@nexus/lit';
import {
  defineAccessBlockedApp,
  formatOpening,
  nextOpening,
  type NexusAccessBlockedApp,
} from '../src/pages/access-blocked/access-blocked-app.js';
import { setLanguage } from '../src/i18n.js';
import { install, textOf, until } from './support.js';

defineAccessBlockedApp();

beforeEach(() => {
  install();
});
afterEach(() => {
  document.body.replaceChildren();
});

function blocked(opening: Date | undefined) {
  const element = document.createElement('nexus-access-blocked-app') as NexusAccessBlockedApp;
  element.opening = opening;
  document.body.append(element);
  return element;
}

describe('next opening from the address of the page', () => {
  it('takes only a positive whole number of milliseconds', () => {
    expect(nextOpening('?next=1792000000000')?.getTime()).toBe(1792000000000);
    for (const search of [
      '',
      '?next=',
      '?next=0',
      '?next=-5',
      '?next=1.5',
      '?next=abc',
      '?next=1e9',
    ]) {
      expect(nextOpening(search), search).toBeUndefined();
    }
    expect(nextOpening('?next=1234567890123456')).toBeUndefined();
  });

  it('formats the day and the time in the language of the page', () => {
    setLanguage('en-GB');
    const text = formatOpening(new Date(2026, 9, 12, 15, 0));
    expect(text).toContain('15:00');
    expect(text.toLowerCase()).toContain('monday');
    setLanguage('pl');
    expect(formatOpening(new Date(2026, 9, 12, 15, 0)).toLowerCase()).toContain('poniedziałek');
    setLanguage('en');
  });
});

describe('page of the closed hours', () => {
  it('says why and when pages open again', async () => {
    const element = blocked(new Date(2026, 9, 12, 15, 0));
    await until(() => textOf(element).includes('Browsing is closed for now'));
    expect(textOf(element)).toContain('A parent set the hours');
    expect(textOf(element)).toContain('Opens again:');
    expect(element.querySelector('h1')?.textContent).toBe('Browsing is closed for now');
    expect(element.querySelector('[role="status"]')).not.toBeNull();
  });

  it('explains itself when the next opening is not known', async () => {
    const element = blocked(undefined);
    await until(() => textOf(element).includes('hours of access set by a parent are closed'));
    expect(textOf(element)).not.toContain('Opens again:');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
