// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-admin/src/components/csv-export-button.tsx
// Responsibility:   Implements csv-export-button.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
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

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
