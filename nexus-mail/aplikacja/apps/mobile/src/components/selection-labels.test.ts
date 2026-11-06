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
