// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/contacts/contact-photo.test.ts
// Responsibility:   Implements contact-photo.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { photoDataUri } from './contact-photo';

interface FakeImage {
  naturalWidth: number;
  naturalHeight: number;
  onload: (() => void) | null;
  onerror: (() => void) | null;
  src: string;
}

let decoded: { width: number; height: number } | 'fail';
let sources: string[];
let context: { drawImage: ReturnType<typeof vi.fn> } | null;
let getContext: { mock: { contexts: unknown[] } };
const canvas = () => getContext.mock.contexts[0] as HTMLCanvasElement;
let toDataUrl: { mock: { calls: unknown[][] } };

beforeEach(() => {
  decoded = { width: 600, height: 400 };
  sources = [];
  context = { drawImage: vi.fn() };
  vi.stubGlobal(
    'Image',
    class {
      naturalWidth = 0;
      naturalHeight = 0;
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      set src(value: string) {
        sources.push(value);
        queueMicrotask(() => {
          if (decoded === 'fail') this.onerror?.();
          else {
            this.naturalWidth = decoded.width;
            this.naturalHeight = decoded.height;
            this.onload?.();
          }
        });
      }
    } satisfies new () => Partial<FakeImage>,
  );
  getContext = vi
    .spyOn(HTMLCanvasElement.prototype, 'getContext')
    .mockImplementation(() => context as unknown as CanvasRenderingContext2D);
  toDataUrl = vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/jpeg;base64,AAAA');
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const picture = () => new File([new Uint8Array([1, 2, 3])], 'zdjecie.png', { type: 'image/png' });

describe('contact photo', () => {
  it('cuts a square from the middle of a large picture and scales it to 256 pixels', async () => {
    const uri = await photoDataUri(picture());
    expect(uri).toBe('data:image/jpeg;base64,AAAA');
    expect(canvas().width).toBe(256);
    expect(canvas().height).toBe(256);
    expect(context?.drawImage).toHaveBeenCalledWith(expect.anything(), 100, 0, 400, 400, 0, 0, 256, 256);
    expect(toDataUrl.mock.calls).toEqual([['image/jpeg', 0.85]]);
    expect(sources[0]).toMatch(/^data:image\/png;base64,/);
  });

  it('keeps a small picture at its size', async () => {
    decoded = { width: 80, height: 120 };
    await photoDataUri(picture());
    expect(canvas().width).toBe(80);
    expect(context?.drawImage).toHaveBeenCalledWith(expect.anything(), 0, 20, 80, 80, 0, 0, 80, 80);
  });

  it('refuses a file that cannot be read', async () => {
    vi.spyOn(FileReader.prototype, 'readAsDataURL').mockImplementation(function (this: FileReader) {
      queueMicrotask(() => {
        this.onerror?.(new ProgressEvent('error') as never);
      });
    });
    await expect(photoDataUri(picture())).rejects.toThrow('picture not read');
  });

  it('tries an empty source when the reader gives no text', async () => {
    vi.spyOn(FileReader.prototype, 'readAsDataURL').mockImplementation(function (this: FileReader) {
      Object.defineProperty(this, 'result', { value: new ArrayBuffer(1) });
      queueMicrotask(() => {
        this.onload?.(new ProgressEvent('load') as never);
      });
    });
    await photoDataUri(picture());
    expect(sources).toEqual(['']);
  });

  it('refuses a file that is not a picture', async () => {
    decoded = 'fail';
    await expect(photoDataUri(picture())).rejects.toThrow('picture not decoded');
  });

  it('refuses when the browser gives no canvas', async () => {
    context = null;
    await expect(photoDataUri(picture())).rejects.toThrow('no canvas');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
