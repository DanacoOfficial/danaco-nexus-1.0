// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/ui/page-transition.tsx
// Responsibility:   Implements page-transition.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Przejście między widokami (motion, sekcja „Przejścia między widokami”): stara treść gaśnie, nowa wchodzi
// kryciem i przesunięciem. Z View Transitions API — jedno przejście przeglądarki.

import { useEffect, useRef, useState, type ReactNode } from "react";
import { cx, type BaseProps } from "./types";
import { useReducedMotion } from "./use-reduced-motion";

export interface PageTransitionProps extends BaseProps {
  /** Zmiana tej wartości uruchamia przejście. */
  viewKey: string;
  children: ReactNode;
}

export function PageTransition({ viewKey, className, children, ...reszta }: PageTransitionProps) {
  const ograniczony = useReducedMotion();
  const [widok, setWidok] = useState({ key: viewKey, tresc: children });
  const poprzedni = useRef(viewKey);

  useEffect(() => {
    if (poprzedni.current === viewKey) {
      setWidok({ key: viewKey, tresc: children });
      return;
    }
    poprzedni.current = viewKey;
    if (!ograniczony && typeof document.startViewTransition === "function") {
      document.startViewTransition(() => setWidok({ key: viewKey, tresc: children }));
      return;
    }
    setWidok({ key: viewKey, tresc: children });
  }, [children, ograniczony, viewKey]);

  return (
    <div key={widok.key} className={cx("ui-widok", className)} {...reszta}>
      {widok.tresc}
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
