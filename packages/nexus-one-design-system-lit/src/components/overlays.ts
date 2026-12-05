// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-one-design-system-lit/src/components/overlays.ts
// Responsibility:   Implements overlays.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { LitElement, html, nothing, type PropertyValues } from 'lit';
import { nextIndex, type MenuItem, type StatusTone } from '@nexus/styles';
import { componentStyles } from '../shared.js';

let dialogCounter = 0;

/** Modal dialog on the native <dialog> element (focus trap, Escape and inertness from the platform). */
export class NxDialog extends LitElement {
  static override styles = componentStyles;
  static override properties = {
    open: { type: Boolean, reflect: true },
    heading: {},
    closeLabel: { attribute: 'close-label' },
  };

  declare open: boolean;
  declare heading: string;
  declare closeLabel: string;
  private readonly headingId = `nx-dialog-${++dialogCounter}`;

  constructor() {
    super();
    this.open = false;
    this.heading = '';
    this.closeLabel = 'Close';
  }

  private get dialog(): HTMLDialogElement | null {
    return this.renderRoot.querySelector('dialog');
  }

  protected override updated(changed: PropertyValues<this>) {
    if (!changed.has('open')) return;
    const dialog = this.dialog!;
    if (this.open && !dialog.open) dialog.showModal();
    if (!this.open && dialog.open) dialog.close();
  }

  close(returnValue = 'dismiss') {
    if (!this.open) return;
    this.open = false;
    this.dispatchEvent(
      new CustomEvent('nx-close', { detail: { returnValue }, bubbles: true, composed: true }),
    );
  }

  private onCancel = (event: Event) => {
    event.preventDefault();
    this.close('cancel');
  };

  override render() {
    return html`<dialog
      class="nx-dialog"
      aria-labelledby=${this.headingId}
      @cancel=${this.onCancel}
    >
      <header class="nx-dialog__header">
        <h2 class="nx-dialog__heading" id=${this.headingId}>${this.heading}</h2>
        <button
          class="nx-icon-button"
          data-variant="ghost"
          data-size="sm"
          type="button"
          aria-label=${this.closeLabel}
          @click=${() => this.close('dismiss')}
        >
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path
              d="M4 4l8 8M12 4l-8 8"
              stroke="currentColor"
              stroke-width="1.5"
              stroke-linecap="round"
            />
          </svg>
        </button>
      </header>
      <div class="nx-dialog__body"><slot></slot></div>
      <footer class="nx-dialog__footer"><slot name="footer"></slot></footer>
    </dialog>`;
  }
}

/** Menu with roving focus (WAI-ARIA menu pattern). Emits `nx-select` with the item id. */
export class NxMenu extends LitElement {
  static override styles = componentStyles;
  static override properties = {
    open: { type: Boolean, reflect: true },
    label: {},
    items: { attribute: false },
  };

  declare open: boolean;
  declare label: string;
  declare items: MenuItem[];

  constructor() {
    super();
    this.open = false;
    this.label = '';
    this.items = [];
  }

  private get buttons(): HTMLButtonElement[] {
    return [...this.renderRoot.querySelectorAll<HTMLButtonElement>('.nx-menu__item')];
  }

  protected override updated(changed: PropertyValues<this>) {
    if (changed.has('open') && this.open) this.focusItem(0);
  }

  private focusItem(index: number) {
    this.buttons.forEach((button, i) => (button.tabIndex = i === index ? 0 : -1));
    this.buttons[index]?.focus();
  }

  private onKeyDown(event: KeyboardEvent) {
    if (event.key === 'Escape' || event.key === 'Tab') {
      this.close();
      return;
    }
    const current = this.buttons.indexOf(
      (this.renderRoot as ShadowRoot).activeElement as HTMLButtonElement,
    );
    const target = nextIndex(event.key, Math.max(current, 0), this.buttons.length);
    if (target !== undefined) {
      event.preventDefault();
      this.focusItem(target);
    }
  }

  private select(item: MenuItem) {
    if (item.disabled) return;
    this.dispatchEvent(
      new CustomEvent('nx-select', { detail: { id: item.id }, bubbles: true, composed: true }),
    );
    this.close();
  }

  close() {
    if (!this.open) return;
    this.open = false;
    this.dispatchEvent(new CustomEvent('nx-close', { bubbles: true, composed: true }));
  }

  override render() {
    if (!this.open) return nothing;
    return html`<ul
      class="nx-menu"
      role="menu"
      aria-label=${this.label}
      data-open
      @keydown=${this.onKeyDown}
    >
      ${this.items.map(
        (item, index) =>
          html`${item.separatorBefore ? html`<li class="nx-menu__separator" role="separator"></li>` : nothing}
            <li role="none">
              <button
                class="nx-menu__item"
                role="menuitem"
                type="button"
                tabindex=${index === 0 ? 0 : -1}
                data-tone=${item.tone ?? 'default'}
                aria-disabled=${item.disabled ? 'true' : 'false'}
                @click=${() => this.select(item)}
              >
                ${item.label}
              </button>
            </li>`,
      )}
    </ul>`;
  }
}

/**
 * Tooltip for the slotted trigger. The text is exposed as the trigger's accessible description
 * (aria-description) because aria-describedby cannot reference across shadow roots.
 */
export class NxTooltip extends LitElement {
  static override styles = componentStyles;
  static override properties = { text: {}, visible: { state: true } };

  declare text: string;
  declare visible: boolean;
  private timer: ReturnType<typeof setTimeout> | undefined;
  static readonly showDelayMs = 500;

  constructor() {
    super();
    this.text = '';
    this.visible = false;
  }

  private get trigger(): Element | undefined {
    return this.renderRoot.querySelector('slot')?.assignedElements()[0];
  }

  private onSlotChange = () => this.trigger?.setAttribute('aria-description', this.text);

  protected override updated(changed: PropertyValues<this>) {
    if (changed.has('text')) this.trigger?.setAttribute('aria-description', this.text);
  }

  private show = () => {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => (this.visible = true), NxTooltip.showDelayMs);
  };

  private hide = () => {
    clearTimeout(this.timer);
    this.visible = false;
  };

  private onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') this.hide();
  };

  override disconnectedCallback() {
    super.disconnectedCallback();
    clearTimeout(this.timer);
  }

  override render() {
    return html`<span
        @pointerenter=${this.show}
        @pointerleave=${this.hide}
        @focusin=${this.show}
        @focusout=${this.hide}
        @keydown=${this.onKeyDown}
        ><slot @slotchange=${this.onSlotChange}></slot
      ></span>
      ${this.visible ? html`<span class="nx-tooltip" role="tooltip">${this.text}</span>` : nothing}`;
  }
}

/** Transient notification. Auto-dismisses after `duration` ms (0 keeps it until dismissed). */
export class NxToast extends LitElement {
  static override styles = componentStyles;
  static override properties = {
    tone: { reflect: true },
    message: {},
    duration: { type: Number },
    dismissLabel: { attribute: 'dismiss-label' },
  };

  declare tone: StatusTone;
  declare message: string;
  declare duration: number;
  declare dismissLabel: string;
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    super();
    this.tone = 'info';
    this.message = '';
    this.duration = 6000;
    this.dismissLabel = 'Dismiss';
  }

  override connectedCallback() {
    super.connectedCallback();
    if (this.duration > 0) this.timer = setTimeout(() => this.dismiss(), this.duration);
  }

  override disconnectedCallback() {
    super.disconnectedCallback();
    clearTimeout(this.timer);
  }

  dismiss() {
    clearTimeout(this.timer);
    this.dispatchEvent(new CustomEvent('nx-dismiss', { bubbles: true, composed: true }));
  }

  override render() {
    return html`<div
      class="nx-toast"
      data-tone=${this.tone}
      role=${this.tone === 'danger' ? 'alert' : 'status'}
    >
      <span class="nx-toast__message">${this.message}</span>
      <slot name="action"></slot>
      <button
        class="nx-icon-button"
        data-variant="ghost"
        data-size="sm"
        type="button"
        aria-label=${this.dismissLabel}
        @click=${() => this.dismiss()}
      >
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <path
            d="M4 4l8 8M12 4l-8 8"
            stroke="currentColor"
            stroke-width="1.5"
            stroke-linecap="round"
          />
        </svg>
      </button>
    </div>`;
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
