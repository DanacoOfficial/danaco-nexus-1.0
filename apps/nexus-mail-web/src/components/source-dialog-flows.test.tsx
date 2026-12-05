// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/source-dialog-flows.test.tsx
// Responsibility:   Implements source-dialog-flows.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { messages } from '../i18n/messages';
import { SOURCE_LIMIT, SourceDialog } from './source-dialog';

const t = messages('pl');

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function open(answer: Response | Promise<Response>) {
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.resolve(answer)),
  );
  return render(<SourceDialog t={t} url="/api/source/e1" onClose={vi.fn()} />);
}

describe('SourceDialog', () => {
  it('reports a source the server refused to give', async () => {
    open(new Response('nie ma', { status: 500 }));
    expect((await screen.findByRole('alert')).textContent).toBe(t.sourceFailed);
  });

  it('shows no more than the limit of a very long source and says that it was cut', async () => {
    open(new Response('a'.repeat(SOURCE_LIMIT + 10)));
    expect(await screen.findByText(t.sourceTruncated)).toBeTruthy();
    expect(document.querySelector('pre')?.textContent).toHaveLength(SOURCE_LIMIT);
  });

  it('does not say that a source within the limit was cut', async () => {
    open(new Response('Subject: Cześć'));
    await screen.findByText('Subject: Cześć');
    expect(screen.queryByText(t.sourceTruncated)).toBeNull();
  });

  it('copies the source and confirms it', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    open(new Response('Subject: Cześć'));
    fireEvent.click(await screen.findByRole('button', { name: t.copy }));
    expect(await screen.findByRole('button', { name: t.copied })).toBeTruthy();
    expect(writeText).toHaveBeenCalledWith('Subject: Cześć');
  });

  it('reports a clipboard that refuses', async () => {
    vi.stubGlobal('navigator', { clipboard: { writeText: () => Promise.reject(new Error('denied')) } });
    open(new Response('Subject: Cześć'));
    fireEvent.click(await screen.findByRole('button', { name: t.copy }));
    expect((await screen.findByRole('alert')).textContent).toBe(t.sourceFailed);
  });

  it('ignores an answer that arrives after the window was closed', async () => {
    let release: (response: Response) => void = () => undefined;
    const late = new Promise<Response>((resolve) => {
      release = resolve;
    });
    const view = open(late);
    view.unmount();
    await act(async () => {
      release(new Response('Subject: za późno'));
      await Promise.resolve();
    });
    expect(screen.queryByLabelText(t.viewSource)).toBeNull();
  });

  it('ignores a failure that arrives after the window was closed', async () => {
    let release: (response: Response) => void = () => undefined;
    const late = new Promise<Response>((resolve) => {
      release = resolve;
    });
    const view = open(late);
    view.unmount();
    await act(async () => {
      release(new Response('nie ma', { status: 500 }));
      await Promise.resolve();
    });
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
