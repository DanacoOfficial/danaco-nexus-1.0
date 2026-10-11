'use client';

import { Button } from '@nexus-mail/design-system/web';
import { download, toCsv } from '../lib/csv';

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
    <Button
      disabled={rows.length === 0}
      onClick={() => {
        download(filename, toCsv(header, rows));
      }}
    >
      {label}
    </Button>
  );
}
