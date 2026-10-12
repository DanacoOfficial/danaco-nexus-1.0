import type { HTMLAttributes, ReactNode } from 'react';
import { cx } from './internal.js';

export type CardTone = 'surface' | 'subtle';

export interface CardProps extends Omit<HTMLAttributes<HTMLElement>, 'children'> {
  /** Element that carries the card: a section for a named block, `li` inside a list, `div` otherwise. */
  as?: 'section' | 'div' | 'li' | 'article';
  /** `surface` is the ordinary block; `subtle` marks a note or a confirmation inside another block. */
  tone?: CardTone;
  children: ReactNode;
}

/** Bordered block that groups the controls and text of one task; its children stack with an even gap. */
export function Card({ as: Element = 'section', tone = 'surface', className, children, ...rest }: CardProps) {
  return (
    <Element {...rest} className={cx('nm-card', `nm-card-${tone}`, className)}>
      {children}
    </Element>
  );
}
