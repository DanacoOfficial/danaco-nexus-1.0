// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-one-design-system-react/src/navigation.tsx
// Responsibility:   Implements navigation.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useLayoutEffect, useRef, type CSSProperties } from 'react';
import { nextIndex, type TabItem } from '@nexus/styles';

export interface TabsProps {
  tabs: TabItem[];
  selected: string;
  label: string;
  onChange: (id: string) => void;
  panelIdPrefix?: string;
}

/** Tab list (WAI-ARIA tabs, automatic activation). Mirrors `<nx-tabs>`. */
export function Tabs({ tabs, selected, label, onChange, panelIdPrefix = 'panel-' }: TabsProps) {
  const listRef = useRef<HTMLDivElement>(null);
  const indicatorRef = useRef<HTMLSpanElement>(null);
  const buttons = () => [...listRef.current!.querySelectorAll<HTMLButtonElement>('[role="tab"]')];

  useLayoutEffect(() => {
    const index = tabs.findIndex((tab) => tab.id === selected);
    const button = buttons()[index];
    if (!button) return;
    indicatorRef.current!.style.setProperty('--nx-tab-x', `${button.offsetLeft}px`);
    indicatorRef.current!.style.setProperty('--nx-tab-width', `${button.offsetWidth}`);
  }, [tabs, selected]);

  const activate = (id: string, focus: boolean) => {
    if (id !== selected) onChange(id);
    if (focus) buttons()[tabs.findIndex((tab) => tab.id === id)]!.focus();
  };

  return (
    <div
      ref={listRef}
      className="nx-tabs"
      role="tablist"
      aria-label={label}
      onKeyDown={(event) => {
        const current = tabs.findIndex((tab) => tab.id === selected);
        const target = nextIndex(event.key, Math.max(current, 0), tabs.length);
        if (target === undefined) return;
        event.preventDefault();
        activate(tabs[target]!.id, true);
      }}
    >
      {tabs.map((tab) => (
        <button
          key={tab.id}
          className="nx-tabs__tab"
          role="tab"
          type="button"
          id={`tab-${tab.id}`}
          aria-selected={tab.id === selected}
          aria-controls={`${panelIdPrefix}${tab.id}`}
          tabIndex={tab.id === selected ? 0 : -1}
          onClick={() => activate(tab.id, false)}
        >
          {tab.label}
        </button>
      ))}
      <span
        ref={indicatorRef}
        className="nx-tabs__indicator"
        aria-hidden="true"
        style={{} as CSSProperties}
      />
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
