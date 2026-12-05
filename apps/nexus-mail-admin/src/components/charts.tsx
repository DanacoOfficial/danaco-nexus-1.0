// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-admin/src/components/charts.tsx
// Responsibility:   Implements charts.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { DataTable } from '@nexus-mail/design-system/web';
import type { ReactNode } from 'react';

const PASS = 'var(--nm-theme-accent-fill)';
const FAIL = 'var(--nm-theme-text-danger)';
const INK = 'var(--nm-theme-text-secondary)';
const GRID = 'var(--nm-theme-border-default)';

export interface DayPoint {
  label: string;
  good: number;
  bad: number;
}

function Legend({ items }: { items: { color: string; label: string }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
      {items.map((item) => (
        <li key={item.label} className="flex items-center gap-2">
          <span aria-hidden className="inline-block size-3 rounded-sm" style={{ background: item.color }} />
          {item.label}
        </li>
      ))}
    </ul>
  );
}

/** Data table behind a chart, for readers who cannot see colors and for exact values. */
export function ChartData({ summary, head, rows }: { summary: string; head: string[]; rows: ReactNode[][] }) {
  return (
    <details>
      <summary className="cursor-pointer text-accent">{summary}</summary>
      <div className="mt-2">
        <DataTable
          label={summary}
          rows={rows}
          rowKey={(_row, index) => String(index)}
          columns={head.map((header, column) => ({
            id: String(column),
            header,
            cell: (row: ReactNode[]) => row[column],
          }))}
        />
      </div>
    </details>
  );
}

const WIDTH = 640;
const HEIGHT = 180;
const LEFT = 36;
const BOTTOM = 22;
const GAP = 2;

/**
 * Daily totals as stacked bars, the good part at the baseline and the bad part on top, with a 2 px gap
 * between segments. Hovering a bar shows its day (the `title` of the group).
 */
export function StackedDayBars({
  points,
  goodLabel,
  badLabel,
  description,
}: {
  points: readonly DayPoint[];
  goodLabel: string;
  badLabel: string;
  description: string;
}) {
  const peak = Math.max(1, ...points.map((point) => point.good + point.bad));
  const plot = { width: WIDTH - LEFT, height: HEIGHT - BOTTOM };
  const slot = plot.width / Math.max(1, points.length);
  const barWidth = Math.max(2, Math.min(24, slot - GAP));
  const scale = (value: number) => (value / peak) * (plot.height - 4);
  return (
    <figure className="flex flex-col gap-2">
      <svg
        role="img"
        aria-label={description}
        viewBox={`0 0 ${String(WIDTH)} ${String(HEIGHT)}`}
        className="h-auto w-full max-w-3xl"
      >
        <line x1={LEFT} x2={WIDTH} y1={plot.height} y2={plot.height} stroke={GRID} />
        <line x1={LEFT} x2={WIDTH} y1={4} y2={4} stroke={GRID} strokeDasharray="2 4" />
        <text x={LEFT - 6} y={10} textAnchor="end" fontSize="11" fill={INK}>
          {peak}
        </text>
        <text x={LEFT - 6} y={plot.height} textAnchor="end" fontSize="11" fill={INK}>
          0
        </text>
        {points.map((point, index) => {
          const x = LEFT + index * slot + (slot - barWidth) / 2;
          const good = scale(point.good);
          const bad = scale(point.bad);
          return (
            <g key={point.label}>
              <title>{`${point.label}: ${String(point.good)} / ${String(point.bad)}`}</title>
              <rect x={x} y={plot.height - good} width={barWidth} height={good} fill={PASS} rx={2} />
              {point.bad > 0 ? (
                <rect
                  x={x}
                  y={plot.height - good - bad - (good > 0 ? GAP : 0)}
                  width={barWidth}
                  height={bad}
                  fill={FAIL}
                  rx={2}
                />
              ) : null}
            </g>
          );
        })}
        {points.length > 0 ? (
          <>
            <text x={LEFT} y={HEIGHT - 4} fontSize="11" fill={INK}>
              {points[0]?.label}
            </text>
            <text x={WIDTH} y={HEIGHT - 4} textAnchor="end" fontSize="11" fill={INK}>
              {points.at(-1)?.label}
            </text>
          </>
        ) : null}
      </svg>
      <Legend
        items={[
          { color: PASS, label: goodLabel },
          { color: FAIL, label: badLabel },
        ]}
      />
    </figure>
  );
}

export interface BarRow {
  label: string;
  good: number;
  bad: number;
}

/** Horizontal bars for a ranking; each row is split into its good and bad part with a 2 px gap. */
export function BarList({
  rows,
  goodLabel,
  badLabel,
}: {
  rows: readonly BarRow[];
  goodLabel?: string;
  badLabel?: string;
}) {
  const peak = Math.max(1, ...rows.map((row) => row.good + row.bad));
  return (
    <figure className="flex flex-col gap-2">
      <ul className="flex flex-col gap-2">
        {rows.map((row) => (
          <li key={row.label} className="grid grid-cols-[minmax(6rem,12rem)_1fr_auto] items-center gap-3">
            <span className="break-all text-sm">{row.label}</span>
            <span className="flex h-3 gap-0.5" aria-hidden>
              <span
                className="rounded-sm"
                style={{ background: PASS, width: `${String((row.good / peak) * 100)}%` }}
              />
              {row.bad > 0 ? (
                <span
                  className="rounded-sm"
                  style={{ background: FAIL, width: `${String((row.bad / peak) * 100)}%` }}
                />
              ) : null}
            </span>
            <span className="text-sm tabular-nums">{row.good + row.bad}</span>
          </li>
        ))}
      </ul>
      <Legend
        items={[
          ...(goodLabel ? [{ color: PASS, label: goodLabel }] : []),
          ...(badLabel ? [{ color: FAIL, label: badLabel }] : []),
        ]}
      />
    </figure>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
