// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/note-markdown.test.ts
// Responsibility:   Implements note-markdown.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, it } from 'vitest';
import { noteHtmlFromMarks } from './note-markdown.js';

describe('noteHtmlFromMarks', () => {
  it('turns paragraphs and line breaks into HTML and escapes what is typed', () => {
    expect(noteHtmlFromMarks('Pierwsza\ndruga\n\nTrzecia <b>')).toBe(
      // `escapeHtml` of the domain writes numeric references (`&#60;`), which every HTML reader takes as `<`.
      '<p>Pierwsza<br>druga</p><p>Trzecia &#60;b&#62;</p>',
    );
  });

  it('reads headings, lists and quotes at the start of a line', () => {
    expect(noteHtmlFromMarks('# Tytuł\n## Podtytuł\n- a\n- b\n1. x\n2. y\n> cytat')).toBe(
      '<h2>Tytuł</h2><h3>Podtytuł</h3><ul><li><p>a</p></li><li><p>b</p></li></ul>' +
        '<ol><li><p>x</p></li><li><p>y</p></li></ol><blockquote><p>cytat</p></blockquote>',
    );
  });

  it('reads bold, italic and links, and leaves unsafe addresses as typed', () => {
    expect(noteHtmlFromMarks('**mocne** i *kursywa* oraz [strona](https://x.pl/a?b=1&c=2)')).toBe(
      '<p><strong>mocne</strong> i <em>kursywa</em> oraz <a href="https://x.pl/a?b=1&#38;c=2">strona</a></p>',
    );
    expect(noteHtmlFromMarks('[x](javascript:alert(1))')).not.toContain('<a ');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
