// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/web/skeleton.tsx
// Responsibility:   Implements skeleton.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { CSSProperties } from 'react';
import { cx } from './internal.js';

export type SkeletonShape = 'line' | 'circle' | 'block';

export interface SkeletonProps {
  shape?: SkeletonShape;
  /** CSS length; lines default to the full width, circles and blocks to 40px. */
  width?: string | number;
  height?: string | number;
  className?: string;
}

/** Placeholder for content that is loading; hidden from assistive technology, the page announces loading itself. */
export function Skeleton({ shape = 'line', width, height, className }: SkeletonProps) {
  const style: CSSProperties = {};
  if (width !== undefined) style.width = width;
  if (height !== undefined) style.height = height;
  return (
    <span className={cx('nm-skeleton', `nm-skeleton-${shape}`, className)} style={style} aria-hidden="true" />
  );
}

export interface SkeletonListProps {
  rows?: number;
  /** Accessible name announced once for the whole list. */
  label: string;
}

/** Loading placeholder shaped like a message list row. */
export function SkeletonList({ rows = 6, label }: SkeletonListProps) {
  return (
    <div className="nm-skeleton-list" role="status" aria-busy="true" aria-label={label}>
      {Array.from({ length: rows }, (_, index) => (
        <div className="nm-skeleton-row" key={index}>
          <Skeleton shape="circle" width={32} height={32} />
          <div className="nm-skeleton-row-text">
            <Skeleton width="45%" height={12} />
            <Skeleton width="80%" height={12} />
          </div>
        </div>
      ))}
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
