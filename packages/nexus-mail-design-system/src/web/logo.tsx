// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/web/logo.tsx
// Responsibility:   Implements logo.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useId } from 'react';

export interface LogoVariantMarkup {
  viewBox: string;
  light: string;
  dark: string;
}

/** Brand mark as produced by `@nexus-mail/brand` (`logo-mark.json`); `{uid}` in ids is replaced per instance. */
export interface LogoMark {
  name: string;
  signet: LogoVariantMarkup;
  horizontal: LogoVariantMarkup;
}

export interface LogoProps {
  mark: LogoMark;
  variant?: 'signet' | 'horizontal';
  height?: number;
  /** Accessible name; an empty string hides the logo when adjacent text already names it. */
  label?: string;
}

export function viewBoxRatio(viewBox: string): number {
  const [, , width, height] = viewBox.split(/\s+/).map(Number);
  return width && height ? width / height : 1;
}

export function Logo({ mark, variant = 'signet', height = 32, label }: LogoProps) {
  const instance = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const markup = mark[variant];
  const name = label ?? mark.name;
  const width = Math.round(height * viewBoxRatio(markup.viewBox) * 100) / 100;
  const render = (theme: 'light' | 'dark') => (
    <svg
      className={`nm-logo-${theme}`}
      xmlns="http://www.w3.org/2000/svg"
      viewBox={markup.viewBox}
      width={width}
      height={height}
      aria-hidden="true"
      focusable="false"
      dangerouslySetInnerHTML={{ __html: markup[theme].replaceAll('{uid}', `${instance}${theme}`) }}
    />
  );
  return (
    <span className="nm-logo" role={name ? 'img' : undefined} aria-label={name || undefined}>
      {render('light')}
      {render('dark')}
    </span>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
