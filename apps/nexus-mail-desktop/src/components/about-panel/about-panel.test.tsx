// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/components/about-panel/about-panel.test.tsx
// Responsibility:   Implements about-panel.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { brandMark } from '../../brand-mark.js';
import { cleanup, has, render, t } from '../../test-support/dom.js';
import { AboutPanel } from './about-panel.js';

afterEach(async () => {
  await cleanup();
});

describe('about the program', () => {
  it('gives the tagline, the version and the rights', async () => {
    const container = await render(<AboutPanel version="1.4.2" />);
    expect(container.querySelector('section')?.getAttribute('aria-label')).toBe(t('settings.about'));
    expect(has(t('about.tagline'))).toBe(true);
    expect(has(t('settings.version', { version: '1.4.2' }))).toBe(true);
    expect(container.textContent).toContain(`© 2025–2026 Danaco Holding Group Sp. z o.o. ${t('about.rights')}`);
  });

  it('shows the mark of the brand when the build has it, and the name of the product otherwise', async () => {
    const container = await render(<AboutPanel version="1.0.0" />);
    if (brandMark) expect(container.querySelector('svg, img')).not.toBeNull();
    else expect(container.querySelector('h3')?.textContent).toBe('Nexus Mail');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
