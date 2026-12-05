// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/webui/src/pages/access-blocked/access-blocked-app.ts
// Responsibility:   Implements access-blocked-app.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { html, LitElement } from 'lit';
import { t, language } from '../../i18n.js';
import { defineElement } from '../../page.js';
import { brandMark } from '../../brand-mark.js';
import { icon } from '../../ui/icons.js';
import { ambientBackground } from '../../ui/page-head.js';
import './access-blocked.css';

/**
 * Next opening from the page's `next` parameter (milliseconds since the epoch, set by the
 * browser); undefined for anything that is not a positive whole number of milliseconds.
 */
export function nextOpening(search: string): Date | undefined {
  const raw = new URLSearchParams(search).get('next');
  if (!raw || !/^\d{1,15}$/.test(raw)) return undefined;
  const milliseconds = Number(raw);
  return milliseconds > 0 ? new Date(milliseconds) : undefined;
}

/** Day of the week and time in the device's time zone, in the language of the browser. */
export function formatOpening(opening: Date): string {
  return opening.toLocaleString(language(), {
    weekday: 'long',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Shown instead of an address outside the hours of access a parent set for a child profile
 * (ADR-0060). The browser opens it with the next opening in `next`.
 */
export class NexusAccessBlockedApp extends LitElement {
  opening: Date | undefined = nextOpening(location.search);

  protected override createRenderRoot() {
    return this;
  }

  protected override render() {
    return html`${ambientBackground()}
      <main class="access-blocked">
        <div class="access-blocked__brand">
          ${brandMark('warning-mark')}
          <p class="access-blocked__wordmark"><span>nexus</span> <strong>one</strong></p>
        </div>
        <section class="access-blocked__card" role="status">
          <span class="access-blocked__icon">${icon('history')}</span>
          <h1 class="access-blocked__title">${t('accessBlockedTitle')}</h1>
          <p class="access-blocked__body">${t('accessBlockedBody')}</p>
          <p class="access-blocked__next">
            ${
              this.opening
                ? t('accessBlockedNext', formatOpening(this.opening))
                : t('accessBlockedNoTime')
            }
          </p>
        </section>
      </main>`;
  }
}

export function defineAccessBlockedApp(): void {
  defineElement('nexus-access-blocked-app', NexusAccessBlockedApp);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
