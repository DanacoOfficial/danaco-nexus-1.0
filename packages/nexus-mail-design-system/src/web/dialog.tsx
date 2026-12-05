// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/web/dialog.tsx
// Responsibility:   Implements dialog.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import {
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  type RefObject,
  useEffect,
  useId,
  useRef,
} from 'react';
import { createPortal } from 'react-dom';
import { cx, focusableWithin } from './internal.js';

export type DialogPlacement = 'center' | 'end' | 'bottom';

export interface DialogProps {
  open: boolean;
  onClose: () => void;
  /** Visible heading and accessible name of the dialog. */
  title: string;
  description?: string;
  /** Accessible name of the close button. */
  closeLabel: string;
  children: ReactNode;
  footer?: ReactNode;
  placement?: DialogPlacement;
  /** Closes on a press outside the panel; turn off for forms that would lose input. */
  dismissOnBackdrop?: boolean;
  /** Element focused on open; defaults to the first control inside the panel. */
  initialFocus?: RefObject<HTMLElement | null>;
  /** Where the dialog is mounted; defaults to the end of `document.body`. */
  container?: HTMLElement | null;
}

let openDialogs = 0;

/** Keeps the page behind a modal from scrolling and from being reached by assistive technology. */
function isolateBackground(panelHost: HTMLElement): () => void {
  openDialogs += 1;
  const previousOverflow = document.body.style.overflow;
  document.body.style.overflow = 'hidden';
  const siblings = [...document.body.children].filter(
    (element): element is HTMLElement =>
      element instanceof HTMLElement && !element.contains(panelHost) && !element.hasAttribute('inert'),
  );
  siblings.forEach((element) => {
    element.setAttribute('inert', '');
  });
  return () => {
    siblings.forEach((element) => {
      element.removeAttribute('inert');
    });
    openDialogs -= 1;
    if (openDialogs === 0) document.body.style.overflow = previousOverflow;
  };
}

/**
 * Modal dialog. Focus moves into the panel on open, Tab cycles inside it, Escape closes, and focus
 * returns to the element that opened it. The rest of the page is inert while the dialog is open.
 */
export function Dialog({
  open,
  onClose,
  title,
  description,
  closeLabel,
  children,
  footer,
  placement = 'center',
  dismissOnBackdrop = true,
  initialFocus,
  container,
}: DialogProps) {
  const host = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    if (!open || !host.current || !panel.current) return undefined;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const release = isolateBackground(host.current);
    const target =
      initialFocus?.current ??
      focusableWithin(panel.current).find((element) => !element.hasAttribute('data-dialog-close')) ??
      panel.current;
    target.focus();
    return () => {
      release();
      if (opener?.isConnected) opener.focus();
    };
  }, [open, initialFocus]);

  if (!open) return null;

  const keydown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.stopPropagation();
      onClose();
      return;
    }
    if (event.key !== 'Tab' || !panel.current) return;
    const stops = focusableWithin(panel.current);
    const first = stops[0];
    const last = stops[stops.length - 1];
    if (!first || !last) {
      event.preventDefault();
      panel.current.focus();
    } else if (
      event.shiftKey &&
      (document.activeElement === first || document.activeElement === panel.current)
    ) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  const backdropPress = (event: MouseEvent<HTMLDivElement>) => {
    if (dismissOnBackdrop && event.target === event.currentTarget) onClose();
  };

  return createPortal(
    <div ref={host} className={cx('nm-dialog-host', `nm-dialog-${placement}`)} onKeyDown={keydown}>
      <div className="nm-dialog-backdrop" onMouseDown={backdropPress}>
        <div
          ref={panel}
          className="nm-dialog-panel"
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          aria-describedby={description ? descriptionId : undefined}
          tabIndex={-1}
        >
          <header className="nm-dialog-header">
            <h2 className="nm-dialog-title" id={titleId}>
              {title}
            </h2>
            <button
              type="button"
              className="nm-dialog-close"
              data-dialog-close=""
              aria-label={closeLabel}
              onClick={onClose}
            >
              <span aria-hidden="true">×</span>
            </button>
          </header>
          {description ? (
            <p className="nm-dialog-description" id={descriptionId}>
              {description}
            </p>
          ) : null}
          <div className="nm-dialog-body">{children}</div>
          {footer ? <footer className="nm-dialog-footer">{footer}</footer> : null}
        </div>
      </div>
    </div>,
    container ?? document.body,
  );
}

export interface SheetProps extends Omit<DialogProps, 'placement'> {
  /** Edge the sheet slides from: the end side on wide screens, the bottom on phones. */
  side?: Exclude<DialogPlacement, 'center'>;
}

/** Dialog attached to an edge of the screen, for secondary tasks that keep the page in view. */
export function Sheet({ side = 'end', ...rest }: SheetProps) {
  return <Dialog {...rest} placement={side} />;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
