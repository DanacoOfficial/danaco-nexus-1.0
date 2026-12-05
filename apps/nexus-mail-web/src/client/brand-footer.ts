// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/client/brand-footer.ts
// Responsibility:   Implements brand-footer.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { brandFooterHtml } from '@nexus-mail/domain';
import type { Editor } from '@tiptap/react';

/** The mark for the footer of a message, placed in `public/brand/email` by `pnpm sync-brand`. */
const FOOTER_MARK = '/brand/email/signature-mark@3x.png';

function dataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      resolve(typeof reader.result === 'string' ? reader.result : '');
    };
    reader.onerror = () => {
      reject(new Error('image not read'));
    };
    reader.readAsDataURL(blob);
  });
}

/**
 * Puts the footer of Nexus Mail (the mark and a line of text) at the end of the content of the editor. The image is
 * read from the application and kept in the content as a `data:` URL; the editor turns it into an inline part when a
 * message is sent. Returns false when the mark is not available (brand files not synchronized).
 */
export async function insertBrandFooter(editor: Editor, text: string): Promise<boolean> {
  const response = await fetch(FOOTER_MARK);
  if (!response.ok) return false;
  const html = brandFooterHtml(await dataUrl(await response.blob()), text);
  editor.chain().focus('end').insertContent(html).run();
  return true;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
