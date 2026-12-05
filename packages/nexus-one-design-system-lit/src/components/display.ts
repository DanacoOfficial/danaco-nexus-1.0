// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-one-design-system-lit/src/components/display.ts
// Responsibility:   Implements display.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { LitElement, html, nothing } from 'lit';
import { initials, progressRatio, type StatusTone, type Tone } from '@nexus/styles';
import { componentStyles } from '../shared.js';

export class NxCard extends LitElement {
  static override styles = componentStyles;
  static override properties = { heading: {}, interactive: { type: Boolean, reflect: true } };
  declare heading: string;
  declare interactive: boolean;

  constructor() {
    super();
    this.heading = '';
    this.interactive = false;
  }

  override render() {
    return html`<section class="nx-card" ?data-interactive=${this.interactive}>
      ${this.heading ? html`<h3 class="nx-card__heading">${this.heading}</h3>` : nothing}
      <slot></slot>
    </section>`;
  }
}

export class NxBadge extends LitElement {
  static override styles = componentStyles;
  static override properties = { tone: { reflect: true } };
  declare tone: Tone;

  constructor() {
    super();
    this.tone = 'neutral';
  }

  override render() {
    return html`<span class="nx-badge" data-tone=${this.tone}><slot></slot></span>`;
  }
}

export class NxAvatar extends LitElement {
  static override styles = componentStyles;
  static override properties = {
    name: {},
    src: {},
    size: { reflect: true },
    failed: { state: true },
  };
  declare name: string;
  declare src: string;
  declare size: 'sm' | 'md' | 'lg' | 'xl';
  declare failed: boolean;

  constructor() {
    super();
    this.name = '';
    this.src = '';
    this.size = 'md';
    this.failed = false;
  }

  override render() {
    const showImage = this.src && !this.failed;
    return html`<span class="nx-avatar" data-size=${this.size} role="img" aria-label=${this.name}>
      ${
        showImage
          ? html`<img
              class="nx-avatar__image"
              src=${this.src}
              alt=""
              @error=${() => (this.failed = true)}
            />`
          : html`<span aria-hidden="true">${initials(this.name)}</span>`
      }
    </span>`;
  }
}

const toneIcons: Record<StatusTone, string> = {
  info: 'M8 7v4M8 5h.01',
  success: 'M5 8.5l2 2 4-4.5',
  warning: 'M8 5v3.5M8 11h.01',
  danger: 'M5.5 5.5l5 5M10.5 5.5l-5 5',
};

export class NxAlert extends LitElement {
  static override styles = componentStyles;
  static override properties = { tone: { reflect: true }, heading: {} };
  declare tone: StatusTone;
  declare heading: string;

  constructor() {
    super();
    this.tone = 'info';
    this.heading = '';
  }

  override render() {
    return html`<div
      class="nx-alert"
      data-tone=${this.tone}
      role=${this.tone === 'danger' ? 'alert' : 'status'}
    >
      <svg class="nx-alert__icon" viewBox="0 0 16 16" aria-hidden="true">
        <circle cx="8" cy="8" r="6.5" fill="none" stroke="currentColor" stroke-width="1.3" />
        <path
          d=${toneIcons[this.tone]}
          fill="none"
          stroke="currentColor"
          stroke-width="1.5"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </svg>
      <p class="nx-alert__heading">${this.heading}</p>
      <div class="nx-alert__body"><slot></slot></div>
    </div>`;
  }
}

export class NxEmptyState extends LitElement {
  static override styles = componentStyles;
  static override properties = { heading: {}, description: {} };
  declare heading: string;
  declare description: string;

  constructor() {
    super();
    this.heading = '';
    this.description = '';
  }

  override render() {
    return html`<div class="nx-empty-state">
      <slot name="icon"></slot>
      <h2 class="nx-empty-state__heading">${this.heading}</h2>
      ${this.description ? html`<p class="nx-empty-state__description">${this.description}</p>` : nothing}
      <slot></slot>
    </div>`;
  }
}

export class NxSpinner extends LitElement {
  static override styles = componentStyles;
  static override properties = { size: { reflect: true }, label: {} };
  declare size: 'sm' | 'md' | 'lg';
  declare label: string;

  constructor() {
    super();
    this.size = 'md';
    this.label = 'Loading';
  }

  override render() {
    return html`<span
      class="nx-spinner"
      data-size=${this.size}
      role="progressbar"
      aria-label=${this.label}
    ></span>`;
  }
}

export class NxProgress extends LitElement {
  static override styles = componentStyles;
  static override properties = {
    value: { type: Number },
    max: { type: Number },
    label: {},
    indeterminate: { type: Boolean, reflect: true },
  };
  declare value: number;
  declare max: number;
  declare label: string;
  declare indeterminate: boolean;

  constructor() {
    super();
    this.value = 0;
    this.max = 100;
    this.label = '';
    this.indeterminate = false;
  }

  override render() {
    const ratio = progressRatio(this.value, this.max);
    return html`<div
      class="nx-progress"
      role="progressbar"
      aria-label=${this.label}
      aria-valuemin="0"
      aria-valuemax=${this.max}
      aria-valuenow=${this.indeterminate ? nothing : Math.round(ratio * this.max)}
      ?data-indeterminate=${this.indeterminate}
      style="--nx-progress: ${ratio}"
    >
      <span class="nx-progress__bar"></span>
    </div>`;
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
