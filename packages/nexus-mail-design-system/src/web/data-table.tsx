// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/web/data-table.tsx
// Responsibility:   Implements data-table.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { ReactNode } from 'react';
import { cx } from './internal.js';

export interface DataTableColumn<Row> {
  id: string;
  header: string;
  /** Hides the header text from the eye while it is still read out; for a column of row actions. */
  headerHidden?: boolean;
  /** Long values without spaces (addresses, identifiers) may break anywhere. */
  breakAnywhere?: boolean;
  cell: (row: Row) => ReactNode;
}

export interface DataTableProps<Row> {
  /** Accessible name of the table, also its caption for assistive technology. */
  label: string;
  columns: readonly DataTableColumn<Row>[];
  rows: readonly Row[];
  rowKey: (row: Row, index: number) => string;
  className?: string;
}

/**
 * Table of records: column headers are bound to their cells and a narrow screen scrolls it sideways; the
 * scrolling area is a tab stop so that a keyboard can reach the hidden columns.
 */
export function DataTable<Row>({ label, columns, rows, rowKey, className }: DataTableProps<Row>) {
  return (
    <div className={cx('nm-data-table-scroll', className)} tabIndex={0}>
      <table className="nm-data-table">
        <caption className="nm-sr-only">{label}</caption>
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column.id} scope="col">
                <span className={column.headerHidden ? 'nm-sr-only' : undefined}>{column.header}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={rowKey(row, index)}>
              {columns.map((column) => (
                <td key={column.id} className={column.breakAnywhere ? 'nm-data-table-break' : undefined}>
                  {column.cell(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
