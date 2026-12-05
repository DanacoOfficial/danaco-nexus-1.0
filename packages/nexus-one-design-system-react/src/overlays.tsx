// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-one-design-system-react/src/overlays.tsx
// Responsibility:   Implements overlays.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import {
  useEffect,
  useEffectEvent,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactElement,
  type ReactNode,
} from 'react';
import { cloneElement } from 'react';
import { nextIndex, type MenuItem, type StatusTone } from '@nexus/styles';

const CloseIcon = () => (
  <svg viewBox="0 0 16 16" aria-hidden="true">
    <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);

export interface DialogProps {
  open: boolean;
  heading: string;
  onClose: (reason: 'dismiss' | 'cancel') => void;
  closeLabel?: string;
  footer?: ReactNode;
  children?: ReactNode;
}

/** Modal dialog on the native <dialog> element. Mirrors `<nx-dialog>`. */
export function Dialog({
  open,
  heading,
  onClose,
  closeLabel = 'Close',
  footer,
  children,
}: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const headingId = useId();

  useEffect(() => {
    const dialog = ref.current!;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="nx-dialog"
      aria-labelledby={headingId}
      onCancel={(event) => {
        event.preventDefault();
        onClose('cancel');
      }}
    >
      <header className="nx-dialog__header">
        <h2 className="nx-dialog__heading" id={headingId}>
          {heading}
        </h2>
        <button
          className="nx-icon-button"
          data-variant="ghost"
          data-size="sm"
          type="button"
          aria-label={closeLabel}
          onClick={() => onClose('dismiss')}
        >
          <CloseIcon />
        </button>
      </header>
      <div className="nx-dialog__body">{children}</div>
      <footer className="nx-dialog__footer">{footer}</footer>
    </dialog>
  );
}

export interface MenuProps {
  open: boolean;
  label: string;
  items: MenuItem[];
  onSelect: (id: string) => void;
  onClose: () => void;
}

/** Menu with roving focus (WAI-ARIA menu pattern). Mirrors `<nx-menu>`. */
export function Menu({ open, ...props }: MenuProps) {
  // Mounting the list only while open gives every opening fresh focus state.
  return open ? <MenuList {...props} /> : null;
}

function MenuList({ label, items, onSelect, onClose }: Omit<MenuProps, 'open'>) {
  const listRef = useRef<HTMLUListElement>(null);
  const [focused, setFocused] = useState(0);

  const buttons = () => [...listRef.current!.querySelectorAll<HTMLButtonElement>('.nx-menu__item')];

  useEffect(() => {
    buttons()[0]?.focus();
  }, []);

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape' || event.key === 'Tab') {
      onClose();
      return;
    }
    const all = buttons();
    const current = all.indexOf(document.activeElement as HTMLButtonElement);
    const target = nextIndex(event.key, Math.max(current, 0), all.length);
    if (target === undefined) return;
    event.preventDefault();
    setFocused(target);
    all[target]!.focus();
  };

  return (
    <ul
      ref={listRef}
      className="nx-menu"
      role="menu"
      aria-label={label}
      data-open=""
      onKeyDown={onKeyDown}
    >
      {items.map((item, index) => (
        <MenuEntry
          key={item.id}
          item={item}
          focused={index === focused}
          onActivate={() => {
            if (item.disabled) return;
            onSelect(item.id);
            onClose();
          }}
        />
      ))}
    </ul>
  );
}

function MenuEntry({
  item,
  focused,
  onActivate,
}: {
  item: MenuItem;
  focused: boolean;
  onActivate: () => void;
}) {
  return (
    <>
      {item.separatorBefore ? <li className="nx-menu__separator" role="separator" /> : null}
      <li role="none">
        <button
          className="nx-menu__item"
          role="menuitem"
          type="button"
          tabIndex={focused ? 0 : -1}
          data-tone={item.tone ?? 'default'}
          aria-disabled={item.disabled ? true : false}
          onClick={onActivate}
        >
          {item.label}
        </button>
      </li>
    </>
  );
}

export const TOOLTIP_SHOW_DELAY_MS = 500;

export interface TooltipProps {
  text: string;
  children: ReactElement<Record<string, unknown>>;
}

/** Tooltip for a single child; the text is also the child's accessible description. */
export function Tooltip({ text, children }: TooltipProps) {
  const [visible, setVisible] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  const show = () => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setVisible(true), TOOLTIP_SHOW_DELAY_MS);
  };
  const hide = () => {
    clearTimeout(timer.current);
    setVisible(false);
  };

  return (
    <span
      onPointerEnter={show}
      onPointerLeave={hide}
      onFocus={show}
      onBlur={hide}
      onKeyDown={(event) => {
        if (event.key === 'Escape') hide();
      }}
    >
      {cloneElement(children, { 'aria-description': text })}
      {visible ? (
        <span className="nx-tooltip" role="tooltip">
          {text}
        </span>
      ) : null}
    </span>
  );
}

export interface ToastProps {
  message: string;
  tone?: StatusTone;
  duration?: number;
  dismissLabel?: string;
  action?: ReactNode;
  onDismiss: () => void;
}

/** Transient notification; auto-dismisses after `duration` ms (0 keeps it). Mirrors `<nx-toast>`. */
export function Toast({
  message,
  tone = 'info',
  duration = 6000,
  dismissLabel = 'Dismiss',
  action,
  onDismiss,
}: ToastProps) {
  const dismiss = useEffectEvent(onDismiss);

  useEffect(() => {
    if (duration <= 0) return undefined;
    const timer = setTimeout(() => dismiss(), duration);
    return () => clearTimeout(timer);
  }, [duration]);

  return (
    <div className="nx-toast" data-tone={tone} role={tone === 'danger' ? 'alert' : 'status'}>
      <span className="nx-toast__message">{message}</span>
      {action}
      <button
        className="nx-icon-button"
        data-variant="ghost"
        data-size="sm"
        type="button"
        aria-label={dismissLabel}
        onClick={onDismiss}
      >
        <CloseIcon />
      </button>
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
