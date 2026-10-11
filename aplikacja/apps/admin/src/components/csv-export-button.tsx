'use client';

import { download, toCsv } from '../lib/csv';
import { buttonClass } from './panel';

/** Downloads the rows currently shown as a CSV file. */
export function CsvExportButton({
  label,
  filename,
  header,
  rows,
}: {
  label: string;
  filename: string;
  header: readonly string[];
  rows: readonly (readonly string[])[];
}) {
  return (
    <button
      type="button"
      className={buttonClass}
      disabled={rows.length === 0}
      onClick={() => {
        download(filename, toCsv(header, rows));
      }}
    >
      {label}
    </button>
  );
}
