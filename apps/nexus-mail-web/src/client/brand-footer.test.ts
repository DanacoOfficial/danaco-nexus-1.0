// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/client/brand-footer.test.ts
// Responsibility:   Implements brand-footer.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import { brandFooterHtml } from '@nexus-mail/domain';
import type { Editor } from '@tiptap/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { insertBrandFooter } from './brand-footer';

const insertContent = vi.fn();
const focus = vi.fn();
const run = vi.fn();

function fakeEditor() {
  const chain = { focus, insertContent, run };
  focus.mockReturnValue(chain);
  insertContent.mockReturnValue(chain);
  return { chain: () => chain } as unknown as Editor;
}

const mark = () => new Blob([new Uint8Array([137, 80, 78, 71])], { type: 'image/png' });

beforeEach(() => {
  for (const mock of [insertContent, focus, run]) mock.mockReset();
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('brand footer', () => {
  it('adds the mark and the line of text at the end of the message', async () => {
    const fetchMock = vi.fn(() => Promise.resolve({ ok: true, blob: () => Promise.resolve(mark()) }));
    vi.stubGlobal('fetch', fetchMock);
    const editor = fakeEditor();
    await expect(insertBrandFooter(editor, 'Wysłano z Nexus Mail')).resolves.toBe(true);
    expect(fetchMock).toHaveBeenCalledWith('/brand/email/signature-mark@3x.png');
    expect(focus).toHaveBeenCalledWith('end');
    const html = insertContent.mock.calls[0]![0] as string;
    expect(html).toContain('Wysłano z Nexus Mail');
    expect(html).toContain('data:image/png;base64,');
    expect(html).toBe(brandFooterHtml(html.match(/data:image\/png;base64,[A-Za-z0-9+/=]+/)![0], 'Wysłano z Nexus Mail'));
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('reports that the mark is missing and leaves the message alone', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve({ ok: false })));
    await expect(insertBrandFooter(fakeEditor(), 'x')).resolves.toBe(false);
    expect(insertContent).not.toHaveBeenCalled();
  });

  it('fails when the mark cannot be read', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve({ ok: true, blob: () => Promise.resolve(mark()) })));
    vi.spyOn(FileReader.prototype, 'readAsDataURL').mockImplementation(function (this: FileReader) {
      queueMicrotask(() => {
        this.onerror?.(new ProgressEvent('error') as never);
      });
    });
    await expect(insertBrandFooter(fakeEditor(), 'x')).rejects.toThrow('image not read');
    expect(insertContent).not.toHaveBeenCalled();
  });

  it('puts an empty address when the reader gives no text', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve({ ok: true, blob: () => Promise.resolve(mark()) })));
    vi.spyOn(FileReader.prototype, 'readAsDataURL').mockImplementation(function (this: FileReader) {
      Object.defineProperty(this, 'result', { value: new ArrayBuffer(1) });
      queueMicrotask(() => {
        this.onload?.(new ProgressEvent('load') as never);
      });
    });
    await expect(insertBrandFooter(fakeEditor(), 'x')).resolves.toBe(true);
    expect(insertContent.mock.calls[0]![0]).toBe(brandFooterHtml('', 'x'));
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
