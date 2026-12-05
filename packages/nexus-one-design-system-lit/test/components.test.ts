// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-one-design-system-lit/test/components.test.ts
// Responsibility:   Implements components.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  componentTags,
  defineComponents,
  NxDialog,
  NxMenu,
  NxTabs,
  NxToast,
  NxTooltip,
} from '../src/index';
import type {
  NxButton,
  NxIconButton,
  NxSelect,
  NxTextField,
  NxCheckbox,
  NxSwitch,
  NxAvatar,
  NxProgress,
} from '../src/index';
import { key, mount, shadow } from './helpers';

afterEach(() => {
  document.body.innerHTML = '';
  vi.useRealTimers();
});

describe('registration', () => {
  it('defines every tag once and tolerates repeated calls', () => {
    defineComponents();
    for (const tag of Object.keys(componentTags)) expect(customElements.get(tag)).toBeDefined();
  });

  it('registers into a custom registry', () => {
    const define = vi.fn();
    defineComponents({ get: () => undefined, define } as unknown as CustomElementRegistry);
    expect(define).toHaveBeenCalledTimes(Object.keys(componentTags).length);
  });
});

describe('nx-button', () => {
  it('renders variant and size and blocks clicks while loading', async () => {
    const el = await mount<NxButton>(
      '<nx-button variant="primary" size="lg" loading>Save</nx-button>',
    );
    const button = shadow(el).querySelector('button')!;
    expect(button.dataset.variant).toBe('primary');
    expect(button.dataset.size).toBe('lg');
    expect(button.getAttribute('aria-busy')).toBe('true');
    expect(shadow(el).querySelector('.nx-spinner')).not.toBeNull();
    const outer = vi.fn();
    el.addEventListener('click', outer);
    button.click();
    expect(outer).not.toHaveBeenCalled();
  });

  it('defaults to secondary/md and submits its form', async () => {
    const form = document.createElement('form');
    const submit = vi.fn((e: Event) => e.preventDefault());
    form.addEventListener('submit', submit);
    form.innerHTML =
      '<nx-button type="submit">Go</nx-button><nx-button type="reset">Reset</nx-button>';
    document.body.append(form);
    const [submitButton, resetButton] = [...form.querySelectorAll<NxButton>('nx-button')];
    await submitButton!.updateComplete;
    await resetButton!.updateComplete;
    expect(shadow(submitButton!).querySelector('button')!.dataset.variant).toBe('secondary');
    const reset = vi.spyOn(form, 'reset');
    shadow(submitButton!).querySelector('button')!.click();
    shadow(resetButton!).querySelector('button')!.click();
    expect(submit).toHaveBeenCalledTimes(1);
    expect(reset).toHaveBeenCalledTimes(1);
  });

  it('does nothing without a form and exposes disabled state', async () => {
    const el = await mount<NxButton>('<nx-button disabled>x</nx-button>');
    expect(shadow(el).querySelector('button')!.disabled).toBe(true);
    const el2 = await mount<NxButton>('<nx-button>x</nx-button>');
    shadow(el2).querySelector('button')!.click();
    expect(shadow(el2).querySelector('button')!.getAttribute('aria-busy')).toBe('false');
  });
});

describe('nx-icon-button', () => {
  it('uses the label as accessible name and exposes toggle state', async () => {
    const el = await mount<NxIconButton>(
      '<nx-icon-button label="Close" pressed="true"><svg></svg></nx-icon-button>',
    );
    const button = shadow(el).querySelector('button')!;
    expect(button.getAttribute('aria-label')).toBe('Close');
    expect(button.getAttribute('aria-pressed')).toBe('true');
    expect(button.dataset.variant).toBe('ghost');
    const plain = await mount<NxIconButton>('<nx-icon-button label="Menu"></nx-icon-button>');
    expect(shadow(plain).querySelector('button')!.hasAttribute('aria-pressed')).toBe(false);
  });
});

describe('nx-text-field', () => {
  it('links label, hint and error to the control', async () => {
    const el = await mount<NxTextField>(
      '<nx-text-field label="E-mail" hint="Work address" required></nx-text-field>',
    );
    const input = shadow(el).querySelector('input')!;
    const label = shadow(el).querySelector('label')!;
    expect(label.htmlFor).toBe(input.id);
    expect(label.textContent).toContain('E-mail');
    expect(shadow(el).querySelector('.nx-field__required')).not.toBeNull();
    expect(input.getAttribute('aria-describedby')).toBe(`${input.id}-hint`);
    el.error = 'Invalid address';
    await el.updateComplete;
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(input.getAttribute('aria-describedby')).toBe(`${input.id}-error`);
    expect(shadow(el).querySelector('[role="alert"]')!.textContent).toBe('Invalid address');
    expect(shadow(el).querySelector('.nx-field')!.hasAttribute('data-invalid')).toBe(true);
  });

  it('emits input and change with the value', async () => {
    const el = await mount<NxTextField>(
      '<nx-text-field label="Name" name="name" placeholder="Jan" type="email" autocomplete="email"></nx-text-field>',
    );
    const input = shadow(el).querySelector('input')!;
    expect(input.type).toBe('email');
    expect(input.getAttribute('autocomplete')).toBe('email');
    const onInput = vi.fn();
    const onChange = vi.fn();
    el.addEventListener('nx-input', (e) => onInput((e as CustomEvent).detail.value));
    el.addEventListener('nx-change', (e) => onChange((e as CustomEvent).detail.value));
    input.value = 'Ada';
    input.dispatchEvent(new Event('input'));
    input.dispatchEvent(new Event('change'));
    expect(onInput).toHaveBeenCalledWith('Ada');
    expect(onChange).toHaveBeenCalledWith('Ada');
    expect(el.value).toBe('Ada');
    expect(shadow(el).querySelector('input')!.getAttribute('aria-describedby')).toBeNull();
  });

  it('renders a textarea when multiline and forwards focus', async () => {
    const el = await mount<NxTextField>('<nx-text-field label="Notes" multiline></nx-text-field>');
    const area = shadow(el).querySelector('textarea')!;
    expect(area).not.toBeNull();
    const onInput = vi.fn();
    el.addEventListener('nx-input', onInput);
    area.value = 'x';
    area.dispatchEvent(new Event('input'));
    area.dispatchEvent(new Event('change'));
    expect(onInput).toHaveBeenCalledTimes(1);
    el.focus();
    expect(shadow(el).activeElement).toBe(area);
  });
});

describe('nx-select', () => {
  it('renders options, selects the value and emits change', async () => {
    const el = await mount<NxSelect>('<nx-select label="Theme" value="dark"></nx-select>');
    el.options = [
      { value: 'light', label: 'Light' },
      { value: 'dark', label: 'Dark' },
    ];
    await el.updateComplete;
    const select = shadow(el).querySelector('select')!;
    expect(select.options).toHaveLength(2);
    expect(select.options[1]!.selected).toBe(true);
    const onChange = vi.fn();
    el.addEventListener('nx-change', (e) => onChange((e as CustomEvent).detail.value));
    select.value = 'light';
    select.dispatchEvent(new Event('change'));
    expect(onChange).toHaveBeenCalledWith('light');
  });
});

describe('nx-checkbox and nx-switch', () => {
  it('toggle and emit nx-change', async () => {
    for (const tag of ['nx-checkbox', 'nx-switch']) {
      const el = await mount<NxCheckbox | NxSwitch>(`<${tag} name="x">Option</${tag}>`);
      const input = shadow(el).querySelector('input')!;
      const onChange = vi.fn();
      el.addEventListener('nx-change', (e) => onChange((e as CustomEvent).detail.checked));
      input.checked = true;
      input.dispatchEvent(new Event('change'));
      await el.updateComplete;
      expect(onChange).toHaveBeenCalledWith(true);
      expect(el.checked).toBe(true);
      expect(el.hasAttribute('checked')).toBe(true);
    }
  });

  it('exposes switch semantics and indeterminate checkboxes', async () => {
    const sw = await mount<NxSwitch>('<nx-switch checked disabled>Sync</nx-switch>');
    const input = shadow(sw).querySelector('input')!;
    expect(input.getAttribute('role')).toBe('switch');
    expect(input.getAttribute('aria-checked')).toBe('true');
    expect(input.disabled).toBe(true);
    const cb = await mount<NxCheckbox>('<nx-checkbox>All</nx-checkbox>');
    cb.indeterminate = true;
    await cb.updateComplete;
    expect(shadow(cb).querySelector('input')!.indeterminate).toBe(true);
  });
});

describe('nx-dialog', () => {
  it('opens modally, closes from the button and reports the reason', async () => {
    const el = await mount<NxDialog>(
      '<nx-dialog heading="Delete file" close-label="Zamknij"><p>Sure?</p></nx-dialog>',
    );
    const dialog = shadow(el).querySelector('dialog')!;
    expect(dialog.getAttribute('aria-labelledby')).toBe(shadow(el).querySelector('h2')!.id);
    el.open = true;
    await el.updateComplete;
    expect(dialog.open).toBe(true);
    const onClose = vi.fn();
    el.addEventListener('nx-close', (e) => onClose((e as CustomEvent).detail.returnValue));
    const closeButton = shadow(el).querySelector<HTMLButtonElement>('.nx-icon-button')!;
    expect(closeButton.getAttribute('aria-label')).toBe('Zamknij');
    closeButton.click();
    await el.updateComplete;
    expect(onClose).toHaveBeenCalledWith('dismiss');
    expect(dialog.open).toBe(false);
    el.close();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('turns Escape (cancel) into a close with reason cancel', async () => {
    const el = await mount<NxDialog>('<nx-dialog open heading="x"></nx-dialog>');
    const onClose = vi.fn();
    el.addEventListener('nx-close', (e) => onClose((e as CustomEvent).detail.returnValue));
    const cancel = new Event('cancel', { cancelable: true });
    shadow(el).querySelector('dialog')!.dispatchEvent(cancel);
    expect(cancel.defaultPrevented).toBe(true);
    expect(onClose).toHaveBeenCalledWith('cancel');
  });

  it('re-renders the heading without toggling the dialog', async () => {
    const el = await mount<NxDialog>('<nx-dialog heading="A"></nx-dialog>');
    el.heading = 'B';
    await el.updateComplete;
    expect(shadow(el).querySelector('h2')!.textContent).toBe('B');
    expect(shadow(el).querySelector('dialog')!.open).toBe(false);
  });
});

describe('nx-menu', () => {
  const items = [
    { id: 'open', label: 'Open' },
    { id: 'rename', label: 'Rename', disabled: true },
    { id: 'delete', label: 'Delete', tone: 'danger' as const, separatorBefore: true },
  ];

  it('renders nothing when closed and focuses the first item when opened', async () => {
    const el = await mount<NxMenu>('<nx-menu label="File actions"></nx-menu>');
    el.items = items;
    await el.updateComplete;
    expect(shadow(el).querySelector('[role="menu"]')).toBeNull();
    el.open = true;
    await el.updateComplete;
    const menu = shadow(el).querySelector('[role="menu"]')!;
    expect(menu.getAttribute('aria-label')).toBe('File actions');
    expect(shadow(el).querySelectorAll('[role="menuitem"]')).toHaveLength(3);
    expect(shadow(el).querySelector('[role="separator"]')).not.toBeNull();
    expect(shadow(el).activeElement?.textContent?.trim()).toBe('Open');
  });

  it('moves focus with arrows, Home and End and closes on Escape', async () => {
    const el = await mount<NxMenu>('<nx-menu open></nx-menu>');
    el.items = items;
    el.open = false;
    await el.updateComplete;
    el.open = true;
    await el.updateComplete;
    const menu = shadow(el).querySelector('[role="menu"]')!;
    key(menu, 'ArrowDown');
    expect(shadow(el).activeElement?.textContent?.trim()).toBe('Rename');
    key(menu, 'End');
    expect(shadow(el).activeElement?.textContent?.trim()).toBe('Delete');
    key(menu, 'ArrowDown');
    expect(shadow(el).activeElement?.textContent?.trim()).toBe('Open');
    expect(key(menu, 'a').defaultPrevented).toBe(false);
    const onClose = vi.fn();
    el.addEventListener('nx-close', onClose);
    key(menu, 'Escape');
    await el.updateComplete;
    expect(onClose).toHaveBeenCalled();
    expect(el.open).toBe(false);
    el.close();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('selects enabled items only', async () => {
    const el = await mount<NxMenu>('<nx-menu></nx-menu>');
    el.items = items;
    el.open = true;
    await el.updateComplete;
    const onSelect = vi.fn();
    el.addEventListener('nx-select', (e) => onSelect((e as CustomEvent).detail.id));
    const buttons = shadow(el).querySelectorAll<HTMLButtonElement>('[role="menuitem"]');
    buttons[1]!.click();
    expect(onSelect).not.toHaveBeenCalled();
    buttons[2]!.click();
    expect(onSelect).toHaveBeenCalledWith('delete');
    expect(el.open).toBe(false);
  });

  it('starts from the first item when focus is outside and closes on Tab', async () => {
    const el = await mount<NxMenu>('<nx-menu></nx-menu>');
    el.items = items;
    el.open = true;
    await el.updateComplete;
    (shadow(el).activeElement as HTMLElement).blur();
    const menu = shadow(el).querySelector('[role="menu"]')!;
    key(menu, 'ArrowUp');
    expect(shadow(el).activeElement?.textContent?.trim()).toBe('Delete');
    key(menu, 'Tab');
    expect(el.open).toBe(false);
  });
});

describe('nx-tabs', () => {
  it('selects with click and arrow keys and wires aria-controls', async () => {
    const el = await mount<NxTabs>(
      '<nx-tabs label="Settings sections" selected="general" panel-id-prefix="section-"></nx-tabs>',
    );
    const panel = document.createElement('div');
    panel.id = 'section-general';
    document.body.append(panel);
    el.tabs = [
      { id: 'general', label: 'General' },
      { id: 'privacy', label: 'Privacy' },
      { id: 'sync', label: 'Sync' },
    ];
    await el.updateComplete;
    const tabs = shadow(el).querySelectorAll<HTMLButtonElement>('[role="tab"]');
    expect(tabs[0]!.getAttribute('aria-selected')).toBe('true');
    expect(tabs[0]!.ariaControlsElements).toEqual([panel]);
    expect(tabs[1]!.ariaControlsElements).toBeNull();
    expect(tabs[1]!.tabIndex).toBe(-1);
    const onChange = vi.fn();
    el.addEventListener('nx-change', (e) => onChange((e as CustomEvent).detail.id));
    tabs[2]!.click();
    await el.updateComplete;
    expect(onChange).toHaveBeenLastCalledWith('sync');
    tabs[2]!.click();
    expect(onChange).toHaveBeenCalledTimes(1);
    const list = shadow(el).querySelector('[role="tablist"]')!;
    key(list, 'ArrowRight');
    await el.updateComplete;
    expect(el.selected).toBe('general');
    expect(shadow(el).activeElement).toBe(tabs[0]);
    expect(key(list, 'x').defaultPrevented).toBe(false);
    const indicator = shadow(el).querySelector<HTMLElement>('.nx-tabs__indicator')!;
    expect(indicator.style.getPropertyValue('--nx-tab-width')).not.toBe('');
  });

  it('handles an unknown selection', async () => {
    const el = await mount<NxTabs>('<nx-tabs selected="missing"></nx-tabs>');
    el.tabs = [{ id: 'a', label: 'A' }];
    await el.updateComplete;
    key(shadow(el).querySelector('[role="tablist"]')!, 'Home');
    await el.updateComplete;
    expect(el.selected).toBe('a');
  });
});

describe('nx-tooltip', () => {
  it('describes the trigger and shows after the delay', async () => {
    vi.useFakeTimers();
    const el = await mount<NxTooltip>(
      '<nx-tooltip text="Reload page"><button>R</button></nx-tooltip>',
    );
    const trigger = el.querySelector('button')!;
    shadow(el).querySelector('slot')!.dispatchEvent(new Event('slotchange'));
    expect(trigger.getAttribute('aria-description')).toBe('Reload page');
    const wrapper = shadow(el).querySelector('span')!;
    wrapper.dispatchEvent(new Event('pointerenter'));
    vi.advanceTimersByTime(NxTooltip.showDelayMs);
    await el.updateComplete;
    expect(shadow(el).querySelector('[role="tooltip"]')!.textContent).toBe('Reload page');
    key(wrapper, 'Escape');
    await el.updateComplete;
    expect(shadow(el).querySelector('[role="tooltip"]')).toBeNull();
    key(wrapper, 'Enter');
    wrapper.dispatchEvent(new Event('focusin'));
    wrapper.dispatchEvent(new Event('focusout'));
    vi.advanceTimersByTime(NxTooltip.showDelayMs);
    await el.updateComplete;
    expect(shadow(el).querySelector('[role="tooltip"]')).toBeNull();
    el.text = 'Stop';
    await el.updateComplete;
    expect(trigger.getAttribute('aria-description')).toBe('Stop');
    el.remove();
  });
});

describe('nx-toast', () => {
  it('auto-dismisses after its duration and uses alert role for danger', async () => {
    vi.useFakeTimers();
    const el = await mount<NxToast>(
      '<nx-toast tone="danger" message="Upload failed" duration="1000"></nx-toast>',
    );
    expect(shadow(el).querySelector('[role="alert"]')!.textContent).toContain('Upload failed');
    const onDismiss = vi.fn();
    el.addEventListener('nx-dismiss', onDismiss);
    vi.advanceTimersByTime(1000);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('stays until dismissed when duration is 0', async () => {
    vi.useFakeTimers();
    const el = await mount<NxToast>(
      '<nx-toast message="Saved" duration="0" dismiss-label="Zamknij"></nx-toast>',
    );
    expect(shadow(el).querySelector('[role="status"]')).not.toBeNull();
    const onDismiss = vi.fn();
    el.addEventListener('nx-dismiss', onDismiss);
    vi.advanceTimersByTime(60000);
    expect(onDismiss).not.toHaveBeenCalled();
    const button = shadow(el).querySelector<HTMLButtonElement>('button')!;
    expect(button.getAttribute('aria-label')).toBe('Zamknij');
    button.click();
    expect(onDismiss).toHaveBeenCalledTimes(1);
    el.remove();
  });

  it('creates with defaults', () => {
    const toast = new NxToast();
    expect([toast.tone, toast.duration]).toEqual(['info', 6000]);
  });
});

describe('display components', () => {
  it('nx-card renders an optional heading and interactive state', async () => {
    const el = await mount('<nx-card heading="Storage" interactive>Body</nx-card>');
    expect(shadow(el).querySelector('h3')!.textContent).toBe('Storage');
    expect(shadow(el).querySelector('.nx-card')!.hasAttribute('data-interactive')).toBe(true);
    const plain = await mount('<nx-card>Body</nx-card>');
    expect(shadow(plain).querySelector('h3')).toBeNull();
  });

  it('nx-badge maps tone', async () => {
    const el = await mount('<nx-badge tone="success">Active</nx-badge>');
    expect(shadow(el).querySelector<HTMLElement>('.nx-badge')!.dataset.tone).toBe('success');
    const plain = await mount('<nx-badge>x</nx-badge>');
    expect(shadow(plain).querySelector<HTMLElement>('.nx-badge')!.dataset.tone).toBe('neutral');
  });

  it('nx-avatar shows the image and falls back to initials on error', async () => {
    const el = await mount<NxAvatar>(
      '<nx-avatar name="Ada Lovelace" src="/a.png" size="lg"></nx-avatar>',
    );
    const root = shadow(el).querySelector('.nx-avatar')!;
    expect(root.getAttribute('aria-label')).toBe('Ada Lovelace');
    const img = shadow(el).querySelector('img')!;
    img.dispatchEvent(new Event('error'));
    await el.updateComplete;
    expect(shadow(el).querySelector('img')).toBeNull();
    expect(root.textContent!.trim()).toBe('AL');
  });

  it('nx-alert chooses role and icon by tone', async () => {
    for (const tone of ['info', 'success', 'warning', 'danger']) {
      const el = await mount(`<nx-alert tone="${tone}" heading="Heads up">Text</nx-alert>`);
      const role = shadow(el).querySelector('.nx-alert')!.getAttribute('role');
      expect(role).toBe(tone === 'danger' ? 'alert' : 'status');
      expect(shadow(el).querySelector('path')!.getAttribute('d')).toBeTruthy();
    }
  });

  it('nx-empty-state renders heading and optional description', async () => {
    const el = await mount(
      '<nx-empty-state heading="No downloads" description="Files you download appear here"></nx-empty-state>',
    );
    expect(shadow(el).querySelector('h2')!.textContent).toBe('No downloads');
    expect(shadow(el).querySelector('p')!.textContent).toContain('appear here');
    const bare = await mount('<nx-empty-state heading="Empty"></nx-empty-state>');
    expect(shadow(bare).querySelector('p')).toBeNull();
  });

  it('nx-spinner and nx-progress expose progressbar semantics', async () => {
    const spinner = await mount('<nx-spinner label="Syncing"></nx-spinner>');
    expect(shadow(spinner).querySelector('[role="progressbar"]')!.getAttribute('aria-label')).toBe(
      'Syncing',
    );
    const progress = await mount<NxProgress>(
      '<nx-progress label="Upload" value="30" max="60"></nx-progress>',
    );
    const bar = shadow(progress).querySelector('[role="progressbar"]')!;
    expect(bar.getAttribute('aria-valuenow')).toBe('30');
    expect(bar.getAttribute('style')).toContain('--nx-progress: 0.5');
    progress.indeterminate = true;
    await progress.updateComplete;
    expect(bar.hasAttribute('aria-valuenow')).toBe(false);
    expect(bar.hasAttribute('data-indeterminate')).toBe(true);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
