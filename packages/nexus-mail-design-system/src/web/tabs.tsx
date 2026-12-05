// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/web/tabs.tsx
// Responsibility:   Implements tabs.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { type KeyboardEvent, type ReactNode, useId } from 'react';
import { cx, nextRovingIndex } from './internal.js';

export interface TabItem {
  id: string;
  label: ReactNode;
  panel: ReactNode;
  disabled?: boolean;
}

export interface TabsProps {
  /** Accessible name of the tab list. */
  label: string;
  tabs: readonly TabItem[];
  /** Id of the selected tab. */
  value: string;
  onChange: (id: string) => void;
  /** Direction of the tab list: left and right arrows for `horizontal`, up and down for `vertical`. */
  orientation?: 'horizontal' | 'vertical';
  className?: string;
}

/**
 * Tabs with automatic activation: the arrow keys, Home and End move focus and select at once, and
 * only the selected tab is in the tab order. Only the selected panel is rendered.
 */
export function Tabs({ label, tabs, value, onChange, orientation = 'horizontal', className }: TabsProps) {
  const base = useId();
  const enabled = tabs.filter((tab) => !tab.disabled);
  const selected = tabs.find((tab) => tab.id === value);

  const keydown = (event: KeyboardEvent<HTMLDivElement>) => {
    const current = enabled.findIndex((tab) => tab.id === value);
    const next = nextRovingIndex(event.key, current < 0 ? 0 : current, enabled.length, orientation);
    const target = next === null ? undefined : enabled[next];
    if (!target) return;
    event.preventDefault();
    onChange(target.id);
    [...event.currentTarget.querySelectorAll<HTMLElement>('[data-tab-id]')]
      .find((element) => element.dataset['tabId'] === target.id)
      ?.focus();
  };

  return (
    <div className={cx('nm-tabs', orientation === 'vertical' && 'nm-tabs-vertical', className)}>
      <div
        className="nm-tabs-list"
        role="tablist"
        aria-label={label}
        aria-orientation={orientation}
        onKeyDown={keydown}
      >
        {tabs.map((tab) => {
          const active = tab.id === value;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              id={`${base}-tab-${tab.id}`}
              data-tab-id={tab.id}
              className="nm-tabs-tab"
              aria-selected={active}
              aria-controls={active ? `${base}-panel-${tab.id}` : undefined}
              tabIndex={active ? 0 : -1}
              disabled={tab.disabled}
              onClick={() => {
                onChange(tab.id);
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
      {selected ? (
        <div
          className="nm-tabs-panel"
          role="tabpanel"
          id={`${base}-panel-${selected.id}`}
          aria-labelledby={`${base}-tab-${selected.id}`}
          tabIndex={0}
        >
          {selected.panel}
        </div>
      ) : null}
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
