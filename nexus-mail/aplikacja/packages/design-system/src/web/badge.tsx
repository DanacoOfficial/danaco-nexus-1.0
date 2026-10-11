import type { HTMLAttributes, ReactNode } from 'react';
import { cx } from './internal.js';

export type BadgeTone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger';

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
  children: ReactNode;
}

/** Status label; the text always says the status, colour only reinforces it. */
export function Badge({ tone = 'neutral', className, children, ...rest }: BadgeProps) {
  return (
    <span {...rest} className={cx('nm-badge', `nm-badge-${tone}`, className)}>
      {children}
    </span>
  );
}

export interface CountBadgeProps {
  count: number;
  max?: number;
  /** Spoken after the number, for example "nieprzeczytane wiadomości". */
  label: string;
  tone?: BadgeTone;
}

export function CountBadge({ count, max = 99, label, tone = 'accent' }: CountBadgeProps) {
  if (count <= 0) return null;
  const shown = count > max ? `${max}+` : String(count);
  return (
    <span className={cx('nm-badge', 'nm-badge-count', `nm-badge-${tone}`)}>
      <span aria-hidden="true">{shown}</span>
      <span className="nm-sr-only">{`${count} ${label}`}</span>
    </span>
  );
}
