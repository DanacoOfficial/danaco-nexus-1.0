import { type DraftInput, draftObject } from '../draft.js';

/** A draft object for the given overrides, with a sender and one recipient filled in. */
export function buildDraftObject(overrides: Partial<DraftInput>): Record<string, unknown> {
  return draftObject(
    {
      identity: { name: 'Jan', email: 'jan@example.com' },
      to: [{ email: 'anna@example.com' }],
      subject: 'Temat',
      textBody: 'Treść',
      ...overrides,
    },
    'drafts',
  );
}
