// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/webui/src/ui/file-badge.ts
// Responsibility:   Implements file-badge.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// File badges: type and colour by extension (mock-up, ADR-0042).
const FILE_COLOURS: Record<string, string> = {
  pdf: '#D93F44',
  doc: '#1F6FEB',
  odt: '#1F6FEB',
  rtf: '#1F6FEB',
  xls: '#13855F',
  ods: '#13855F',
  csv: '#13855F',
  ppt: '#C2620F',
  odp: '#C2620F',
  jpg: '#7A3DEB',
  jpeg: '#7A3DEB',
  png: '#7A3DEB',
  gif: '#7A3DEB',
  svg: '#7A3DEB',
  webp: '#7A3DEB',
};

export function fileBadge(name: string): { label: string; colour: string } {
  const dot = name.lastIndexOf('.');
  // Office Open XML extensions show as their classic names (docx → DOC).
  const ext =
    dot > 0
      ? name
          .slice(dot + 1)
          .toLowerCase()
          .replace(/^(doc|xls|ppt)x$/, '$1')
      : '';
  return {
    label: ext ? ext.slice(0, 4).toUpperCase() : '·',
    colour: FILE_COLOURS[ext] ?? '#56607A',
  };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
