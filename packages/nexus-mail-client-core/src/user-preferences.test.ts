// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/user-preferences.test.ts
// Responsibility:   Implements user-preferences.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from 'vitest';
import { calendarZone, phishingReport, receiptAction, UNDO_CHOICES } from './user-preferences.js';

describe('calendarZone', () => {
  it('uses the zone the person chose, else the one of the device', () => {
    expect(calendarZone({ timeZone: 'Europe/Warsaw' }, 'America/New_York')).toBe('Europe/Warsaw');
    expect(calendarZone({ timeZone: '' }, 'America/New_York')).toBe('America/New_York');
  });
});

describe('receiptAction', () => {
  const asked = { receiptRequested: true };
  it('asks, answers or leaves the request by the policy', () => {
    expect(receiptAction('ask', asked)).toBe('ask');
    expect(receiptAction('always', asked)).toBe('send');
    expect(receiptAction('never', asked)).toBe('none');
  });

  it('does nothing when nobody asked for a receipt', () => {
    expect(receiptAction('always', { receiptRequested: false })).toBe('none');
  });
});

describe('phishingReport', () => {
  const view = { blobId: 'b1', size: 1200 };
  it('writes a message with the reported one attached as .eml', () => {
    expect(phishingReport(view, ' abuse@example.org ', 'Zgłoszenie phishingu')).toEqual({
      kind: 'fields',
      fields: {
        to: 'abuse@example.org',
        subject: 'Zgłoszenie phishingu',
        attachments: [{ blobId: 'b1', type: 'message/rfc822', name: 'report.eml', size: 1200 }],
      },
    });
  });

  it('writes nothing without an address or without the message blob', () => {
    expect(phishingReport(view, '  ', 's')).toBeNull();
    expect(phishingReport({ blobId: '', size: 0 }, 'a@b.pl', 's')).toBeNull();
  });
});

describe('UNDO_CHOICES', () => {
  it('starts with "off" and stays within the limit of the settings (60 s)', () => {
    expect(UNDO_CHOICES[0]).toBe(0);
    expect(Math.max(...UNDO_CHOICES)).toBe(60);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
