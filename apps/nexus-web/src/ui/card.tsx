// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/ui/card.tsx
// Responsibility:   Implements card.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Karta: wspólna powierzchnia treści (ui-kit, sekcja „Karty” — część wspólna kart).

import type { ReactNode } from "react";
import { cx, type BaseProps } from "./types";

export interface CardProps extends BaseProps {
  /** Cała karta jest jednym celem kliknięcia. */
  onClick?: () => void;
  href?: string;
  selected?: boolean;
  /** Uniesienie i cień przy wskazaniu — dla kart klikalnych. */
  interactive?: boolean;
  header?: ReactNode;
  footer?: ReactNode;
  children?: ReactNode;
}

export function Card({ onClick, href, selected = false, interactive, header, footer, className, children, ...reszta }: CardProps) {
  const klikalna = interactive ?? Boolean(onClick || href);
  const klasy = cx(
    "ui-przejscie-tresc block overflow-hidden rounded-lg border bg-raised text-start shadow-soft",
    selected ? "border-accent" : "border-line",
    klikalna && "hover:-translate-y-[var(--distance-nudge)] hover:border-line-strong hover:shadow-medium",
    className,
  );
  const wnetrze = (
    <div className="flex flex-col" style={{ padding: "var(--space-role-inset-card)", gap: "var(--space-role-stack-tight)" }}>
      {header}
      {children}
      {footer}
    </div>
  );

  if (href) {
    return (
      <a href={href} className={klasy} aria-current={selected ? "true" : undefined} {...reszta}>
        {wnetrze}
      </a>
    );
  }
  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={cx(klasy, "w-full")} aria-pressed={selected} {...reszta}>
        {wnetrze}
      </button>
    );
  }
  return (
    <div className={klasy} {...reszta}>
      {wnetrze}
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
