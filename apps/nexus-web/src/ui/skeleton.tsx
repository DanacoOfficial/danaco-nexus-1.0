// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/ui/skeleton.tsx
// Responsibility:   Implements skeleton.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Szkielet treści (ui-kit, sekcja „Skeleton”). Zawsze aria-hidden; region nadrzędny ogłasza
// wczytywanie przez aria-busy.

import { cx, type BaseProps } from "./types";

export interface SkeletonProps extends BaseProps {
  shape?: "text" | "circle" | "rect";
  width?: string;
  height?: string;
  /** Liczba wierszy dla kształtu „text”. */
  lines?: number;
}

const SZEROKOSCI = ["92%", "76%", "84%", "60%"];

export function Skeleton({ shape = "text", width, height, lines = 1, className, ...reszta }: SkeletonProps) {
  if (shape === "text" && lines > 1) {
    return (
      <div className={cx("flex w-full flex-col", className)} style={{ gap: "var(--space-2)" }} aria-hidden="true" {...reszta}>
        {Array.from({ length: lines }, (_, index) => (
          <span
            key={index}
            className="ui-szkielet block rounded-sm"
            style={{ inlineSize: width ?? SZEROKOSCI[index % SZEROKOSCI.length], blockSize: height ?? "var(--space-3)" }}
          />
        ))}
      </div>
    );
  }

  return (
    <span
      aria-hidden="true"
      className={cx("ui-szkielet block", shape === "circle" ? "rounded-full" : "rounded-sm", className)}
      style={{
        inlineSize: width ?? (shape === "circle" ? "var(--space-8)" : "100%"),
        blockSize: height ?? (shape === "circle" ? "var(--space-8)" : "var(--space-3)"),
      }}
      {...reszta}
    />
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
