// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/components/splash/splash.tsx
// Responsibility:   Implements splash.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { Logo } from '@nexus-mail/design-system/web';
import { brandMark } from '../../brand-mark.js';
import './splash.css';

export interface SplashProps {
  /** The text announced while the application starts (for example "Wczytywanie…"). */
  label: string;
}

/**
 * The screen of the start: the signet of the mark (96 px, far above the minimum of 24 px) on the canvas colour of the
 * theme, until the state of the sign-in is known.
 */
export function Splash({ label }: SplashProps) {
  return (
    <main className="splash" aria-busy="true">
      {brandMark ? <Logo mark={brandMark} variant="signet" height={96} label="Nexus Mail" /> : null}
      <p className="splash-label" role="status">
        {label}
      </p>
    </main>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
