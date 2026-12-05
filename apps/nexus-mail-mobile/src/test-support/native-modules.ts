// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/test-support/native-modules.ts
// Responsibility:   Implements native-modules.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { createElement, type ReactNode } from 'react';
import { reactShim } from './native-tree.js';

type StateListener = (state: string) => void;

const listeners = new Set<StateListener>();

/** What the `react-native` module is mocked with. */
export const reactNative = {
  View: 'View',
  Text: 'Text',
  Platform: { OS: 'android' },
  AppState: {
    addEventListener: (_event: string, listener: StateListener) => {
      listeners.add(listener);
      return {
        remove: () => {
          listeners.delete(listener);
        },
      };
    },
  },
};

/** What `@nexus-mail/client-core/react` is mocked with. */
export const clientCoreReact = {
  useObservable: <S extends object>(source: { subscribe: (onChange: () => void) => () => void; snapshot: () => S }): S =>
    reactShim.useSyncExternalStore(source.subscribe, source.snapshot),
};

/** Moves the app to the background or back, as `AppState` reports it. */
export function changeAppState(state: 'active' | 'background' | 'inactive'): void {
  for (const listener of [...listeners]) listener(state);
}

export function appStateListeners(): number {
  return listeners.size;
}

/** A theme in which every token exists and reads as the number 1. */
const token: unknown = new Proxy(function placeholder() {}, {
  get: (_target, key) => (key === Symbol.toPrimitive ? () => 1 : token),
});

interface DialogProps {
  visible: boolean;
  title?: string;
  closeLabel?: string;
  onClose?: () => void;
  children?: ReactNode;
  footer?: ReactNode;
}

/** What `@nexus-mail/design-system/native-ui` is mocked with. */
export const nativeUi = {
  Button: 'Button',
  Chip: 'Chip',
  Input: 'Input',
  Dialog: (props: DialogProps) =>
    props.visible
      ? createElement('Dialog', { title: props.title, closeLabel: props.closeLabel, onClose: props.onClose }, props.children, props.footer)
      : null,
  useStyles: (factory: (theme: unknown) => object) => factory(token),
};

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
