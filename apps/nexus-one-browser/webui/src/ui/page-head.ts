// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/webui/src/ui/page-head.ts
// Responsibility:   Implements page-head.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { html, nothing } from 'lit';
import { brandMark } from '../brand-mark.js';
import './page-head.css';

/** Head of a full-tab page: mark and wordmark, title (the page's h1) and an optional lead. */
export function pageHead(id: string, title: string, lead?: string, orbit = false) {
  return html`<header class="page-head">
    <div class="page-head__brand">
      ${brandMark(id, orbit)}
      <p class="page-head__wordmark"><span>nexus</span> <strong>one</strong></p>
    </div>
    <h1 class="page-head__title">${title}</h1>
    ${lead ? html`<p class="page-head__lead">${lead}</p>` : nothing}
  </header>`;
}

/** The Laguna background shared by full-tab pages (rules in page.css). */
export function ambientBackground() {
  return html`<div class="ambient" aria-hidden="true">
    <span class="ambient__blob ambient__blob--1"></span>
    <span class="ambient__blob ambient__blob--2"></span>
    <span class="ambient__blob ambient__blob--3"></span>
  </div>`;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
