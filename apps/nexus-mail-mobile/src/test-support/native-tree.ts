// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/test-support/native-tree.ts
// Responsibility:   Implements native-tree.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { EffectCallback, ReactNode } from 'react';

/**
 * A small renderer for the tests of the phone components: it calls the function components, keeps their state and
 * effects, and returns the host elements they describe. A test mocks `react` with `reactShim`. No device or DOM.
 */

type Cleanup = ReturnType<EffectCallback>;
type Deps = readonly unknown[] | undefined;

interface EffectSlot {
  deps: Deps;
  cleanup: Cleanup;
  started: boolean;
}

interface Instance {
  hooks: unknown[];
  cursor: number;
  effects: EffectSlot[];
  owner: NativeRenderer;
}

interface ElementLike {
  type: unknown;
  props: Record<string, unknown>;
  key: string | null;
}

export interface HostNode {
  type: string;
  props: Record<string, unknown>;
  children: (HostNode | string)[];
}

const FRAGMENT = Symbol.for('react.fragment');

let active: Instance | null = null;

function instance(): Instance {
  if (!active) throw new Error('A hook was called outside of a rendered component');
  return active;
}

function slot<T>(create: (owner: Instance) => T): T {
  const owner = instance();
  const index = owner.cursor;
  owner.cursor += 1;
  if (index >= owner.hooks.length) owner.hooks.push(create(owner));
  return owner.hooks[index] as T;
}

const changed = (previous: Deps, next: Deps): boolean =>
  previous === undefined ||
  next === undefined ||
  previous.length !== next.length ||
  next.some((value, index) => !Object.is(value, previous[index]));

function useState<S>(initial: S | (() => S)): [S, (next: S | ((previous: S) => S)) => void] {
  const holder = slot((owner) => {
    const made: { value: S; set: (next: S | ((previous: S) => S)) => void } = {
      value: typeof initial === 'function' ? (initial as () => S)() : initial,
      set: (next) => {
        const value = typeof next === 'function' ? (next as (previous: S) => S)(made.value) : next;
        if (Object.is(value, made.value)) return;
        made.value = value;
        owner.owner.markDirty();
      },
    };
    return made;
  });
  return [holder.value, holder.set];
}

function useEffect(create: () => Cleanup, deps?: Deps): void {
  const owner = instance();
  const effect = slot((home) => {
    const made: EffectSlot = { deps: undefined, cleanup: undefined, started: false };
    home.effects.push(made);
    return made;
  });
  if (effect.started && !changed(effect.deps, deps)) return;
  effect.started = true;
  effect.deps = deps;
  owner.owner.queueEffect(effect, create);
}

function useRef<T>(initial: T): { current: T } {
  return slot(() => ({ current: initial }));
}

function useMemo<T>(factory: () => T, deps: Deps): T {
  const memo = slot(() => ({ deps: undefined as Deps, value: undefined as T, made: false }));
  if (!memo.made || changed(memo.deps, deps)) {
    memo.value = factory();
    memo.deps = deps;
    memo.made = true;
  }
  return memo.value;
}

function useCallback<T>(callback: T, deps: Deps): T {
  return useMemo(() => callback, deps);
}

function useSyncExternalStore<T>(subscribe: (onChange: () => void) => () => void, getSnapshot: () => T): T {
  const owner = instance().owner;
  useEffect(
    () =>
      subscribe(() => {
        owner.markDirty();
      }),
    [subscribe],
  );
  return getSnapshot();
}

/** What a test puts in place of the hooks of `react`. */
export const reactShim = {
  useState,
  useEffect,
  useLayoutEffect: useEffect,
  useRef,
  useMemo,
  useCallback,
  useSyncExternalStore,
};

const callbackOf = (props: Record<string, unknown>, name: string): ((...args: unknown[]) => unknown) => {
  const found = props[name];
  if (typeof found !== 'function') throw new Error(`The element has no ${name}`);
  return found as (...args: unknown[]) => unknown;
};

export class NativeRenderer {
  root: (HostNode | string)[] = [];
  private element: ReactNode;
  private readonly instances = new Map<string, Instance>();
  private seen = new Set<string>();
  private dirty = true;
  private queue: { effect: EffectSlot; create: () => Cleanup }[] = [];

  constructor(element: ReactNode) {
    this.element = element;
  }

  markDirty(): void {
    this.dirty = true;
  }

  /** Renders the same tree with other props, as the parent would after a change. */
  async update(element: ReactNode): Promise<void> {
    this.element = element;
    this.dirty = true;
    this.render();
    await this.settle();
  }

  queueEffect(effect: EffectSlot, create: () => Cleanup): void {
    this.queue.push({ effect, create });
  }

  /** Draws again until nothing is left to draw, running the effects after every pass. */
  render(): void {
    for (let pass = 0; this.dirty || this.queue.length > 0; pass += 1) {
      if (pass >= 50) throw new Error('The component keeps changing its own state');
      if (this.dirty) {
        this.dirty = false;
        this.draw();
      }
      for (const { effect, create } of this.queue.splice(0)) {
        effect.cleanup?.();
        effect.cleanup = create();
      }
    }
  }

  /** Lets the promises that are already due finish, and draws what they changed. */
  async settle(): Promise<void> {
    for (let turn = 0; turn < 30; turn += 1) {
      await Promise.resolve();
      this.render();
    }
  }

  unmount(): void {
    for (const owner of this.instances.values()) for (const effect of owner.effects) effect.cleanup?.();
    this.instances.clear();
    this.queue = [];
    this.root = [];
  }

  private draw(): void {
    this.seen = new Set();
    this.root = this.expand(this.element, 'r');
    for (const [key, owner] of this.instances) {
      if (this.seen.has(key)) continue;
      for (const effect of owner.effects) effect.cleanup?.();
      this.instances.delete(key);
    }
  }

  private expand(node: ReactNode, path: string): (HostNode | string)[] {
    if (node === null || node === undefined || typeof node === 'boolean') return [];
    if (typeof node === 'string' || typeof node === 'number') return [String(node)];
    if (Array.isArray(node)) {
      return (node as ReactNode[]).flatMap((child, index) => this.expand(child, `${path}.${String(index)}`));
    }
    const element = node as unknown as ElementLike;
    if (element.type === FRAGMENT) return this.expand(element.props['children'] as ReactNode, `${path}.f`);
    if (typeof element.type === 'string') {
      const { children, ...props } = element.props;
      return [{ type: element.type, props, children: this.expand(children as ReactNode, `${path}.c`) }];
    }
    if (typeof element.type !== 'function') throw new Error('This kind of element is not supported by the test renderer');
    const component = element.type as (props: Record<string, unknown>) => ReactNode;
    const key = `${path}/${element.key ?? ''}:${component.name}`;
    let owner = this.instances.get(key);
    if (!owner) {
      owner = { hooks: [], cursor: 0, effects: [], owner: this };
      this.instances.set(key, owner);
    }
    this.seen.add(key);
    owner.cursor = 0;
    const outer = active;
    active = owner;
    try {
      return this.expand(component(element.props), key);
    } finally {
      active = outer;
    }
  }

  nodes(type?: string): HostNode[] {
    const found: HostNode[] = [];
    const visit = (children: (HostNode | string)[]) => {
      for (const child of children) {
        if (typeof child === 'string') continue;
        if (type === undefined || child.type === type) found.push(child);
        visit(child.children);
      }
    };
    visit(this.root);
    return found;
  }

  /** The text inside a node, in reading order. */
  textOf(node: HostNode | string): string {
    if (typeof node === 'string') return node;
    return node.children.map((child) => this.textOf(child)).join('');
  }

  /** The text of every `Text` element. */
  lines(): string[] {
    return this.nodes('Text').map((node) => this.textOf(node));
  }

  has(wanted: string | RegExp): boolean {
    return this.lines().some((line) => (typeof wanted === 'string' ? line === wanted : wanted.test(line)));
  }

  /** The `Button` or `Chip` with this title. */
  button(title: string): HostNode | undefined {
    return [...this.nodes('Button'), ...this.nodes('Chip')].find((node) => node.props['title'] === title);
  }

  field(label: string): HostNode | undefined {
    return this.nodes('Input').find((node) => node.props['label'] === label);
  }

  /** Presses a button. A disabled one does nothing, as on the phone. */
  async press(title: string): Promise<void> {
    const found = this.button(title);
    if (!found) throw new Error(`No button titled ${title}`);
    if (found.props['disabled'] === true || found.props['loading'] === true) return;
    callbackOf(found.props, 'onPress')();
    await this.settle();
  }

  async enter(label: string, text: string): Promise<void> {
    const found = this.field(label);
    if (!found) throw new Error(`No field labelled ${label}`);
    callbackOf(found.props, 'onChangeText')(text);
    await this.settle();
  }

  async submit(label: string): Promise<void> {
    const found = this.field(label);
    if (!found) throw new Error(`No field labelled ${label}`);
    callbackOf(found.props, 'onSubmitEditing')();
    await this.settle();
  }
}

const mounted: NativeRenderer[] = [];

export async function mountNative(element: ReactNode): Promise<NativeRenderer> {
  const renderer = new NativeRenderer(element);
  mounted.push(renderer);
  renderer.render();
  await renderer.settle();
  return renderer;
}

export function unmountAll(): void {
  for (const renderer of mounted.splice(0)) renderer.unmount();
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
