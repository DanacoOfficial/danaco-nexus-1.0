// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/webui/src/ui/surface.ts
// Responsibility:   Implements surface.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { html, nothing } from 'lit';
import { icon, type IconName } from './icons.js';
import './surface.css';
import './pill.css';

/** Head of a settings card: icon tile, title (an h2 with the given id) and an optional hint. */
export function surfaceHead(name: IconName, id: string, title: string, hint?: string) {
  return html`<div class="surface__head">
    <span class="surface__icon">${icon(name)}</span>
    <div class="surface__heading">
      <h2 class="surface__title" id=${id}>${title}</h2>
      ${hint ? html`<p class="surface__hint">${hint}</p>` : nothing}
    </div>
  </div>`;
}

export type PillTone = 'ok' | 'warn' | 'danger' | 'info' | 'neutral';

export function pill(tone: PillTone, text: string) {
  return html`<span class="pill ${tone === 'neutral' ? '' : `pill--${tone}`}">${text}</span>`;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
