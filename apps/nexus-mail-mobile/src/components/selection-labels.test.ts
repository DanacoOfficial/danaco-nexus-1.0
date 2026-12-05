// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/components/selection-labels.test.ts
// Responsibility:   Implements selection-labels.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { createClientTranslator } from '@nexus-mail/client-core';
import { describe, expect, it } from 'vitest';
import { selectionLabels } from './selection-labels';

describe('selection labels', () => {
  it('give the texts of the multiple selection in the language of the app', () => {
    const polish = createClientTranslator('pl', 'UTC');
    const labels = selectionLabels(polish);
    expect(labels.clear).toBe(polish.t('mail.clearSelection'));
    expect(labels.select).toBe(polish.t('mail.select'));
    expect(labels.deselect).toBe(polish.t('mail.deselect'));
    expect(labels.count(3)).toBe(polish.t('mail.selectedCount', { count: 3 }));
    expect(labels.count(3)).toContain('3');
    const english = selectionLabels(createClientTranslator('en', 'UTC'));
    expect(english.select).not.toBe(labels.select);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
