// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-domain/src/templates.ts
// Responsibility:   Implements templates.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { escapeHtml } from './bodies.js';

/** Values a template can refer to as `{{name}}`; unknown names stay as typed. */
export interface TemplateValues {
  name?: string;
  email?: string;
  recipient?: string;
  date?: string;
  subject?: string;
}

export const TEMPLATE_VARIABLES = ['name', 'email', 'recipient', 'date', 'subject'] as const;

const VARIABLE = /\{\{\s*([a-z]+)\s*\}\}/g;

function fill(source: string, values: TemplateValues, escape: (value: string) => string): string {
  return source.replace(VARIABLE, (match, key: string) => {
    const value = (values as Record<string, string | undefined>)[key];
    return value === undefined ? match : escape(value);
  });
}

export function applyTemplateText(text: string, values: TemplateValues): string {
  return fill(text, values, (value) => value);
}

/** Values are escaped, so a name with `<` cannot add markup to a message. */
export function applyTemplateHtml(html: string, values: TemplateValues): string {
  return fill(html, values, escapeHtml);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
