// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-one-design-system-react/src/display.tsx
// Responsibility:   Implements display.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useState, type CSSProperties, type ReactNode } from 'react';
import { initials, progressRatio, type StatusTone, type Tone } from '@nexus/styles';

export function Card({
  heading,
  interactive = false,
  children,
}: {
  heading?: string;
  interactive?: boolean;
  children?: ReactNode;
}) {
  return (
    <section className="nx-card" data-interactive={interactive ? '' : undefined}>
      {heading ? <h3 className="nx-card__heading">{heading}</h3> : null}
      {children}
    </section>
  );
}

export function Badge({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span className="nx-badge" data-tone={tone}>
      {children}
    </span>
  );
}

export function Avatar({
  name,
  src,
  size = 'md',
}: {
  name: string;
  src?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}) {
  const [failed, setFailed] = useState(false);
  return (
    <span className="nx-avatar" data-size={size} role="img" aria-label={name}>
      {src && !failed ? (
        <img className="nx-avatar__image" src={src} alt="" onError={() => setFailed(true)} />
      ) : (
        <span aria-hidden="true">{initials(name)}</span>
      )}
    </span>
  );
}

const toneIcons: Record<StatusTone, string> = {
  info: 'M8 7v4M8 5h.01',
  success: 'M5 8.5l2 2 4-4.5',
  warning: 'M8 5v3.5M8 11h.01',
  danger: 'M5.5 5.5l5 5M10.5 5.5l-5 5',
};

export function Alert({
  tone = 'info',
  heading,
  children,
}: {
  tone?: StatusTone;
  heading: string;
  children?: ReactNode;
}) {
  return (
    <div className="nx-alert" data-tone={tone} role={tone === 'danger' ? 'alert' : 'status'}>
      <svg className="nx-alert__icon" viewBox="0 0 16 16" aria-hidden="true">
        <circle cx="8" cy="8" r="6.5" fill="none" stroke="currentColor" strokeWidth="1.3" />
        <path
          d={toneIcons[tone]}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <p className="nx-alert__heading">{heading}</p>
      <div className="nx-alert__body">{children}</div>
    </div>
  );
}

export function EmptyState({
  heading,
  description,
  icon,
  children,
}: {
  heading: string;
  description?: string;
  icon?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="nx-empty-state">
      {icon}
      <h2 className="nx-empty-state__heading">{heading}</h2>
      {description ? <p className="nx-empty-state__description">{description}</p> : null}
      {children}
    </div>
  );
}

export function Spinner({
  size = 'md',
  label = 'Loading',
}: {
  size?: 'sm' | 'md' | 'lg';
  label?: string;
}) {
  return <span className="nx-spinner" data-size={size} role="progressbar" aria-label={label} />;
}

export function Progress({
  value = 0,
  max = 100,
  label,
  indeterminate = false,
}: {
  value?: number;
  max?: number;
  label: string;
  indeterminate?: boolean;
}) {
  const ratio = progressRatio(value, max);
  return (
    <div
      className="nx-progress"
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={indeterminate ? undefined : Math.round(ratio * max)}
      data-indeterminate={indeterminate ? '' : undefined}
      style={{ '--nx-progress': ratio } as CSSProperties}
    >
      <span className="nx-progress__bar" />
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
