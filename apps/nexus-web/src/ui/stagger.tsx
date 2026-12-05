// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/ui/stagger.tsx
// Responsibility:   Implements stagger.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Kaskada wejścia: kolejne dzieci dostają opóźnienie --stagger-step, najwyżej --stagger-max
// kroków (motion, sekcja „Choreografia”). Elementy od piątego wchodzą razem z czwartym.

import { Children, cloneElement, isValidElement, type CSSProperties, type ReactNode } from "react";
import { cx, type BaseProps } from "./types";

const MAKS_KROKOW = 4;

export interface StaggerProps extends BaseProps {
  as?: "div" | "ul" | "ol" | "section";
  children: ReactNode;
}

export function opoznienieKaskady(index: number): CSSProperties {
  const krok = Math.min(index, MAKS_KROKOW);
  return { "--ui-opoznienie": `calc(var(--stagger-step) * ${krok})` } as CSSProperties;
}

export function Stagger({ as: Element = "div", className, children, ...reszta }: StaggerProps) {
  const dzieci = Children.toArray(children).map((dziecko, index) => {
    if (!isValidElement<{ className?: string; style?: CSSProperties }>(dziecko)) return dziecko;
    return cloneElement(dziecko, {
      className: cx(dziecko.props.className, "ui-wejscie"),
      style: { ...opoznienieKaskady(index), ...dziecko.props.style },
    });
  });

  return (
    <Element className={className} {...reszta}>
      {dzieci}
    </Element>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
