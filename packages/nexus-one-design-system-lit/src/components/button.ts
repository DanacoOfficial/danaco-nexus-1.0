// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-one-design-system-lit/src/components/button.ts
// Responsibility:   Implements button.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { LitElement, html, nothing } from 'lit';
import type { Size, Variant } from '@nexus/styles';
import { componentStyles } from '../shared.js';

/** Action button. Mirrors `<Button>` from @nexus/react. */
export class NxButton extends LitElement {
  static override styles = componentStyles;
  static override properties = {
    variant: { reflect: true },
    size: { reflect: true },
    type: {},
    disabled: { type: Boolean, reflect: true },
    loading: { type: Boolean, reflect: true },
  };
  static formAssociated = true;

  declare variant: Variant;
  declare size: Size;
  declare type: 'button' | 'submit' | 'reset';
  declare disabled: boolean;
  declare loading: boolean;
  private readonly internals: ElementInternals | undefined;

  constructor() {
    super();
    this.variant = 'secondary';
    this.size = 'md';
    this.type = 'button';
    this.disabled = false;
    this.loading = false;
    this.internals =
      typeof this.attachInternals === 'function' ? this.attachInternals() : undefined;
  }

  private handleClick(event: MouseEvent) {
    if (this.disabled || this.loading) {
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }
    const form = this.internals?.form;
    if (form && this.type === 'submit') form.requestSubmit();
    if (form && this.type === 'reset') form.reset();
  }

  override render() {
    return html`<button
      class="nx-button"
      part="button"
      type="button"
      data-variant=${this.variant}
      data-size=${this.size}
      ?disabled=${this.disabled}
      aria-busy=${this.loading ? 'true' : 'false'}
      @click=${this.handleClick}
    >
      ${
        this.loading
          ? html`<span
              class="nx-spinner nx-button__spinner"
              data-size="sm"
              aria-hidden="true"
            ></span>`
          : nothing
      }
      <span class="nx-button__label"><slot></slot></span>
    </button>`;
  }
}

/** Icon-only button; `label` becomes the accessible name. */
export class NxIconButton extends LitElement {
  static override styles = componentStyles;
  static override properties = {
    label: {},
    variant: { reflect: true },
    size: { reflect: true },
    disabled: { type: Boolean, reflect: true },
    pressed: {},
  };

  declare label: string;
  declare variant: Variant;
  declare size: Size;
  declare disabled: boolean;
  declare pressed: 'true' | 'false' | undefined;

  constructor() {
    super();
    this.label = '';
    this.variant = 'ghost';
    this.size = 'md';
    this.disabled = false;
    this.pressed = undefined;
  }

  override render() {
    return html`<button
      class="nx-icon-button"
      part="button"
      type="button"
      data-variant=${this.variant}
      data-size=${this.size}
      aria-label=${this.label}
      title=${this.label}
      aria-pressed=${this.pressed ?? nothing}
      ?disabled=${this.disabled}
    >
      <slot></slot>
    </button>`;
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
