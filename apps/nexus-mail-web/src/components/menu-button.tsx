// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/menu-button.tsx
// Responsibility:   Implements menu-button.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from 'react';

export interface MenuItem {
  id: string;
  label: string;
  disabled?: boolean;
  /** Shown with a check mark; the item then acts as a toggle. */
  checked?: boolean;
  /** Colour dot before the label (categories). */
  swatch?: string;
  separatorBefore?: boolean;
}

export interface MenuButtonProps {
  label: string;
  items: readonly MenuItem[];
  onSelect: (id: string) => void;
  children?: ReactNode;
  className?: string;
  disabled?: boolean;
}

/** Button that opens a menu: arrow keys move, Enter picks, Escape closes and returns focus to the button. */
export function MenuButton({ label, items, onSelect, children, className, disabled }: MenuButtonProps) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<CSSProperties>({});
  const button = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLUListElement>(null);

  useEffect(() => {
    if (!open) return undefined;
    menu.current?.querySelector<HTMLElement>('[role^="menuitem"]:not([disabled])')?.focus();
    const away = (event: MouseEvent) => {
      if (!menu.current?.contains(event.target as Node) && !button.current?.contains(event.target as Node))
        setOpen(false);
    };
    document.addEventListener('mousedown', away);
    return () => {
      document.removeEventListener('mousedown', away);
    };
  }, [open]);

  function toggle() {
    const rect = button.current?.getBoundingClientRect();
    if (rect) {
      const right = rect.left > window.innerWidth / 2;
      setPosition({
        position: 'fixed',
        top: rect.bottom + 4,
        ...(right ? { right: window.innerWidth - rect.right } : { left: rect.left }),
      });
    }
    setOpen((current) => !current);
  }

  function key(event: React.KeyboardEvent) {
    const entries = [
      ...(menu.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]:not([disabled])') ?? []),
    ];
    const index = entries.indexOf(document.activeElement as HTMLElement);
    const move = (target: number) => {
      event.preventDefault();
      entries[(target + entries.length) % entries.length]?.focus();
    };
    if (event.key === 'ArrowDown') move(index + 1);
    else if (event.key === 'ArrowUp') move(index - 1);
    else if (event.key === 'Home') move(0);
    else if (event.key === 'End') move(entries.length - 1);
    else if (event.key === 'Escape') {
      event.stopPropagation();
      setOpen(false);
      button.current?.focus();
    } else if (event.key === 'Tab') setOpen(false);
  }

  return (
    <>
      <button
        ref={button}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        disabled={disabled}
        className={className ?? 'rounded-lg px-3 py-1.5 hover:bg-hover disabled:opacity-50'}
        onClick={toggle}
      >
        {children ?? label}
      </button>
      {open ? (
        <ul
          ref={menu}
          role="menu"
          aria-label={label}
          style={position}
          className="nm-enter z-50 min-w-48 rounded-xl border border-line bg-raised p-1 shadow-xl"
          onKeyDown={key}
        >
          {items.map((item) => {
            const toggleItem = item.checked !== undefined;
            return (
              <li
                key={item.id}
                role="none"
                className={item.separatorBefore ? 'mt-1 border-t border-line pt-1' : ''}
              >
                <button
                  type="button"
                  role={toggleItem ? 'menuitemcheckbox' : 'menuitem'}
                  {...(toggleItem ? { 'aria-checked': item.checked } : {})}
                  disabled={item.disabled}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left hover:bg-hover disabled:opacity-50"
                  onClick={() => {
                    setOpen(false);
                    button.current?.focus();
                    onSelect(item.id);
                  }}
                >
                  {toggleItem ? (
                    <span aria-hidden="true" className="w-4">
                      {item.checked ? '✓' : ''}
                    </span>
                  ) : null}
                  {item.swatch ? (
                    <span
                      aria-hidden="true"
                      className="size-3 rounded-full"
                      style={{ background: item.swatch }}
                    />
                  ) : null}
                  <span>{item.label}</span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
