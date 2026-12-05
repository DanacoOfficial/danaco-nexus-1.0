// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-one-design-system-lit/src/components/fields.ts
// Responsibility:   Implements fields.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { LitElement, html, nothing, type PropertyValues } from 'lit';
import { ifDefined } from 'lit/directives/if-defined.js';
import type { SelectOption } from '@nexus/styles';
import { componentStyles } from '../shared.js';

let fieldCounter = 0;

/** Shared label/hint/error layout and form participation for text-like fields. */
abstract class FieldElement extends LitElement {
  static override styles = componentStyles;
  static formAssociated = true;
  static override properties = {
    label: {},
    name: { reflect: true },
    value: {},
    hint: {},
    error: {},
    required: { type: Boolean, reflect: true },
    disabled: { type: Boolean, reflect: true },
  };

  declare label: string;
  declare name: string;
  declare value: string;
  declare hint: string;
  declare error: string;
  declare required: boolean;
  declare disabled: boolean;
  protected readonly fieldId = `nx-field-${++fieldCounter}`;
  protected readonly internals: ElementInternals | undefined;

  constructor() {
    super();
    this.label = '';
    this.name = '';
    this.value = '';
    this.hint = '';
    this.error = '';
    this.required = false;
    this.disabled = false;
    this.internals =
      typeof this.attachInternals === 'function' ? this.attachInternals() : undefined;
  }

  protected override updated(changed: PropertyValues<this>) {
    if (changed.has('value')) this.internals?.setFormValue(this.value);
  }

  protected get describedBy(): string | undefined {
    if (this.error) return `${this.fieldId}-error`;
    if (this.hint) return `${this.fieldId}-hint`;
    return undefined;
  }

  protected emit(type: 'input' | 'change', value: string) {
    this.value = value;
    this.dispatchEvent(
      new CustomEvent(`nx-${type}`, { detail: { value }, bubbles: true, composed: true }),
    );
  }

  protected renderField(control: unknown) {
    return html`<div class="nx-field" ?data-invalid=${Boolean(this.error)}>
      <label class="nx-field__label" for=${this.fieldId}
        >${this.label}${this.required ? html`<span class="nx-field__required" aria-hidden="true">*</span>` : nothing}</label
      >
      ${control}
      ${
        this.error
          ? html`<span class="nx-field__error" id="${this.fieldId}-error" role="alert"
              >${this.error}</span
            >`
          : this.hint
            ? html`<span class="nx-field__hint" id="${this.fieldId}-hint">${this.hint}</span>`
            : nothing
      }
    </div>`;
  }
}

export class NxTextField extends FieldElement {
  static override properties = {
    ...FieldElement.properties,
    type: {},
    placeholder: {},
    autocomplete: {},
    multiline: { type: Boolean },
  };

  declare type: 'text' | 'email' | 'password' | 'search' | 'url' | 'tel' | 'number';
  declare placeholder: string;
  declare autocomplete: string;
  declare multiline: boolean;

  constructor() {
    super();
    this.type = 'text';
    this.placeholder = '';
    this.autocomplete = '';
    this.multiline = false;
  }

  override focus() {
    this.renderRoot.querySelector<HTMLElement>('.nx-field__control')?.focus();
  }

  private onInput = (event: Event) => this.emit('input', (event.target as HTMLInputElement).value);
  private onChange = (event: Event) =>
    this.emit('change', (event.target as HTMLInputElement).value);

  override render() {
    const control = this.multiline
      ? html`<textarea
          class="nx-field__control"
          id=${this.fieldId}
          name=${ifDefined(this.name || undefined)}
          .value=${this.value}
          placeholder=${ifDefined(this.placeholder || undefined)}
          ?required=${this.required}
          ?disabled=${this.disabled}
          aria-invalid=${this.error ? 'true' : 'false'}
          aria-describedby=${ifDefined(this.describedBy)}
          @input=${this.onInput}
          @change=${this.onChange}
        ></textarea>`
      : html`<input
          class="nx-field__control"
          id=${this.fieldId}
          name=${ifDefined(this.name || undefined)}
          type=${this.type}
          .value=${this.value}
          placeholder=${ifDefined(this.placeholder || undefined)}
          autocomplete=${ifDefined(this.autocomplete || undefined)}
          ?required=${this.required}
          ?disabled=${this.disabled}
          aria-invalid=${this.error ? 'true' : 'false'}
          aria-describedby=${ifDefined(this.describedBy)}
          @input=${this.onInput}
          @change=${this.onChange}
        />`;
    return this.renderField(control);
  }
}

export class NxSelect extends FieldElement {
  static override properties = { ...FieldElement.properties, options: { attribute: false } };

  declare options: SelectOption[];

  constructor() {
    super();
    this.options = [];
  }

  private onChange = (event: Event) =>
    this.emit('change', (event.target as HTMLSelectElement).value);

  override render() {
    return this.renderField(
      html`<select
        class="nx-field__control"
        id=${this.fieldId}
        name=${ifDefined(this.name || undefined)}
        ?required=${this.required}
        ?disabled=${this.disabled}
        aria-invalid=${this.error ? 'true' : 'false'}
        aria-describedby=${ifDefined(this.describedBy)}
        @change=${this.onChange}
      >
        ${this.options.map(
          (option) =>
            html`<option value=${option.value} ?selected=${option.value === this.value}>
              ${option.label}
            </option>`,
        )}
      </select>`,
    );
  }
}

/** Shared state for checkbox-like controls. */
abstract class ToggleElement extends LitElement {
  static override styles = componentStyles;
  static formAssociated = true;
  static override properties = {
    checked: { type: Boolean, reflect: true },
    disabled: { type: Boolean, reflect: true },
    name: {},
    value: {},
  };

  declare checked: boolean;
  declare disabled: boolean;
  declare name: string;
  declare value: string;
  protected readonly internals: ElementInternals | undefined;

  constructor() {
    super();
    this.checked = false;
    this.disabled = false;
    this.name = '';
    this.value = 'on';
    this.internals =
      typeof this.attachInternals === 'function' ? this.attachInternals() : undefined;
  }

  protected override updated() {
    this.internals?.setFormValue(this.checked ? this.value : null);
  }

  protected onChange = (event: Event) => {
    this.checked = (event.target as HTMLInputElement).checked;
    this.dispatchEvent(
      new CustomEvent('nx-change', {
        detail: { checked: this.checked },
        bubbles: true,
        composed: true,
      }),
    );
  };
}

export class NxCheckbox extends ToggleElement {
  static override properties = { ...ToggleElement.properties, indeterminate: { type: Boolean } };
  declare indeterminate: boolean;

  constructor() {
    super();
    this.indeterminate = false;
  }

  override render() {
    return html`<label class="nx-checkbox">
      <input
        class="nx-checkbox__input"
        type="checkbox"
        .checked=${this.checked}
        .indeterminate=${this.indeterminate}
        ?disabled=${this.disabled}
        @change=${this.onChange}
      />
      <span><slot></slot></span>
    </label>`;
  }
}

export class NxSwitch extends ToggleElement {
  override render() {
    return html`<label class="nx-switch">
      <input
        class="nx-switch__input"
        type="checkbox"
        role="switch"
        .checked=${this.checked}
        aria-checked=${this.checked ? 'true' : 'false'}
        ?disabled=${this.disabled}
        @change=${this.onChange}
      />
      <span><slot></slot></span>
    </label>`;
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
