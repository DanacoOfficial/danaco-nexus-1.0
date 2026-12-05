// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/test-support/dom.ts
// Responsibility:   Implements dom.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { createClientTranslator } from '@nexus-mail/client-core';
import { act, createElement, type ReactElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { type AppServices, AppServicesProvider } from '../app-context.js';

/**
 * Rendering and querying for the tests of the screens of the desktop app: a real DOM (jsdom), the real components of
 * the design system and the real texts, with only the services of the signed-in app replaced by test doubles.
 */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

export const translator = createClientTranslator('pl', 'UTC');
export const t = translator.t;

const mounted: { root: Root; container: HTMLElement }[] = [];

/** The services every screen reads; a test passes what its screen uses beyond these. */
export function services(over: Partial<AppServices> = {}): AppServices {
  const base: Partial<AppServices> = {
    translator,
    online: true,
    ownAddress: 'anna@example.pl',
    identities: [],
    mailboxes: [],
    categories: [],
    mailboxChoices: [],
  };
  return { ...base, ...over } as AppServices;
}

export async function render(ui: ReactElement, app: Partial<AppServices> = {}): Promise<HTMLElement> {
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  mounted.push({ root, container });
  await act(async () => {
    root.render(createElement(AppServicesProvider, { value: services(app), children: ui }));
    await Promise.resolve();
  });
  return container;
}

/** Lets the promises and timers that are already due run, and the screen draw what they changed. */
export async function settle(): Promise<void> {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

export async function cleanup(): Promise<void> {
  for (const { root, container } of mounted.splice(0)) {
    await act(async () => {
      root.unmount();
      await Promise.resolve();
    });
    container.remove();
  }
}

const matches = (text: string | null, wanted: string | RegExp): boolean =>
  text !== null && (typeof wanted === 'string' ? text.trim() === wanted : wanted.test(text));

/** The element whose own text is the wanted one (an exact string, or a pattern). */
export function byText(wanted: string | RegExp, scope: ParentNode = document.body): HTMLElement | null {
  const found = [...scope.querySelectorAll<HTMLElement>('*')].filter((element) => {
    const own = [...element.childNodes]
      .filter((node) => node.nodeType === Node.TEXT_NODE)
      .map((node) => node.textContent ?? '')
      .join('');
    return matches(own, wanted);
  });
  return found[0] ?? null;
}

export function has(wanted: string | RegExp, scope: ParentNode = document.body): boolean {
  return byText(wanted, scope) !== null;
}

export function button(name: string | RegExp, scope: ParentNode = document.body): HTMLButtonElement {
  const found = [...scope.querySelectorAll<HTMLButtonElement>('button')].find(
    (element) => matches(element.getAttribute('aria-label'), name) || matches(element.textContent, name),
  );
  if (!found) throw new Error(`No button named ${String(name)}`);
  return found;
}

export function hasButton(name: string | RegExp, scope: ParentNode = document.body): boolean {
  return [...scope.querySelectorAll<HTMLButtonElement>('button')].some(
    (element) => matches(element.getAttribute('aria-label'), name) || matches(element.textContent, name),
  );
}

type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

/** The form control that has this label (a `label` element or an `aria-label`). */
export function control(label: string | RegExp, scope: ParentNode = document.body): Control {
  for (const element of scope.querySelectorAll<HTMLLabelElement>('label')) {
    if (!matches(element.textContent, label)) continue;
    const target = element.control ?? element.querySelector<Control>('input, select, textarea');
    if (target instanceof HTMLInputElement || target instanceof HTMLSelectElement || target instanceof HTMLTextAreaElement)
      return target;
  }
  const named = [...scope.querySelectorAll<Control>('input, select, textarea')].find((element) =>
    matches(element.getAttribute('aria-label'), label),
  );
  if (!named) throw new Error(`No field labelled ${String(label)}`);
  return named;
}

export async function click(element: Element): Promise<void> {
  await act(async () => {
    (element as HTMLElement).click();
    await Promise.resolve();
  });
}

export async function enter(element: Control, value: string): Promise<void> {
  const prototype =
    element instanceof HTMLSelectElement
      ? HTMLSelectElement.prototype
      : element instanceof HTMLTextAreaElement
        ? HTMLTextAreaElement.prototype
        : HTMLInputElement.prototype;
  await act(async () => {
    Object.getOwnPropertyDescriptor(prototype, 'value')?.set?.call(element, value);
    element.dispatchEvent(new Event(element instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }));
    await Promise.resolve();
  });
}

export async function check(element: HTMLInputElement, checked: boolean): Promise<void> {
  if (element.checked !== checked) await click(element);
}

export async function submit(form: HTMLFormElement): Promise<void> {
  await act(async () => {
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await Promise.resolve();
  });
}

export async function press(target: Element, name: string): Promise<void> {
  await act(async () => {
    target.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true }));
    await Promise.resolve();
  });
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
