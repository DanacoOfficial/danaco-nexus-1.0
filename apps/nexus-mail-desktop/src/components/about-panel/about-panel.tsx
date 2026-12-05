// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/components/about-panel/about-panel.tsx
// Responsibility:   Implements about-panel.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { Logo } from '@nexus-mail/design-system/web';
import { brandMark } from '../../brand-mark.js';
import { useApp } from '../../app-context.js';
import './about-panel.css';

export interface AboutPanelProps {
  /** The version of the installed application (from the shell). */
  version: string;
}

/**
 * The window "O programie" of the settings: the horizontal logo (32 px, the size of the header of an application),
 * the version, the producer and the rights. The text of the licence of the repository is not repeated here.
 */
export function AboutPanel({ version }: AboutPanelProps) {
  const { translator } = useApp();
  const t = translator.t;
  return (
    <section className="about-panel" aria-label={t('settings.about')}>
      {brandMark ? (
        <Logo mark={brandMark} variant="horizontal" height={32} />
      ) : (
        <h3 className="about-panel-name">Nexus Mail</h3>
      )}
      <p className="about-panel-text">{t('about.tagline')}</p>
      <p className="about-panel-text">{t('settings.version', { version })}</p>
      <p className="about-panel-text">
        © 2025–2026 Danaco Holding Group Sp. z o.o. {t('about.rights')}
      </p>
    </section>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
