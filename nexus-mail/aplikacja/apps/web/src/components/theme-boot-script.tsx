'use client';

import { THEME_BOOT_SCRIPT } from '@nexus-mail/design-system/web';

/** Sets the chosen theme before the first paint (see `brand-logo.tsx` for why this is a client module). */
export function ThemeBootScript({ nonce }: { nonce?: string | undefined }) {
  return <script nonce={nonce} dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />;
}
