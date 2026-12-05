// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/webui/test/document-attachments.test.ts
// Responsibility:   Implements document-attachments.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it, vi } from 'vitest';
import {
  ATTACHMENTS_FOLDER,
  fileFromActive,
  putInCloud,
  safeFileName,
} from '../src/document-attachments.js';
import type { NexusCloud } from '../src/nexus-cloud.js';

describe('names of documents handed to the assistant', () => {
  it('decodes the name from the address and keeps it as one path segment', () => {
    expect(safeFileName('Raport%20roczny.pdf')).toBe('Raport roczny.pdf');
    expect(safeFileName('a%2Fb%5Cc.pdf')).toBe('a b c.pdf');
    expect(safeFileName('line\nbreak.pdf')).toBe('line break.pdf');
  });

  it('adds the extension of a PDF to a name without one', () => {
    expect(safeFileName('download')).toBe('download.pdf');
    expect(safeFileName('REPORT.PDF')).toBe('REPORT.PDF');
  });

  it('falls back to a fixed name when nothing usable is left', () => {
    expect(safeFileName('')).toBe('document.pdf');
    expect(safeFileName('..')).toBe('document.pdf');
    expect(safeFileName('%2F')).toBe('document.pdf');
  });

  it('keeps a name with a broken escape as it is', () => {
    expect(safeFileName('100%.pdf')).toBe('100%.pdf');
  });
});

describe('open PDF as a file', () => {
  it('rebuilds the bytes from base64', async () => {
    const file = fileFromActive({
      name: 'raport.pdf',
      mimeType: 'application/pdf',
      data: btoa('%PDF-1.7'),
    });
    expect(file.name).toBe('raport.pdf');
    expect(file.type).toBe('application/pdf');
    expect(await file.text()).toBe('%PDF-1.7');
  });
});

describe('putting a file in the Cloud', () => {
  it('creates the folder, uploads the file and returns its path', async () => {
    const calls: string[] = [];
    const cloud = {
      ensureFolder: vi.fn(async (path: string) => void calls.push(`folder ${path}`)),
      upload: vi.fn(async (_file: File, path: string) => void calls.push(`upload ${path}`)),
    } as unknown as NexusCloud;
    const path = await putInCloud(cloud, new File(['x'], 'umowa.pdf'));
    expect(path).toBe(`${ATTACHMENTS_FOLDER}/umowa.pdf`);
    expect(calls).toEqual([
      `folder ${ATTACHMENTS_FOLDER}`,
      `upload ${ATTACHMENTS_FOLDER}/umowa.pdf`,
    ]);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
