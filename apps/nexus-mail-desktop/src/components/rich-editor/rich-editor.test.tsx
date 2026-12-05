// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/components/rich-editor/rich-editor.test.tsx
// Responsibility:   Implements rich-editor.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import { SIGNATURE_CLASS } from '@nexus-mail/domain';
import type { Editor } from '@tiptap/core';
import { act, createRef, type RefObject, useState } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { button, cleanup, click, control, enter, has, hasButton, render, settle, submit, t, translator } from '../../test-support/dom.js';
import { MAX_INLINE_IMAGE_BYTES, RichEditor, type RichEditorOptions, setSignature, Signature } from './rich-editor.js';

const BODY_LABEL = 'Treść wiadomości';

beforeAll(() => {
  // jsdom has no layout; ProseMirror asks for rectangles when it scrolls the selection into view.
  const rect = { x: 0, y: 0, top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0, toJSON: () => ({}) };
  Range.prototype.getBoundingClientRect = () => rect as DOMRect;
  Range.prototype.getClientRects = () =>
    ({ length: 0, item: () => null, [Symbol.iterator]: function* () {} }) as unknown as DOMRectList;
  Element.prototype.scrollIntoView = () => undefined;
  document.elementFromPoint = () => null;
});

afterEach(async () => {
  await cleanup();
  vi.restoreAllMocks();
});

/** The window re-renders the editor at every change of the content; so does this stand-in. */
function Host(props: RichEditorOptions) {
  const [, setChanges] = useState(0);
  return (
    <RichEditor
      {...props}
      onChange={() => {
        props.onChange();
        setChanges((count) => count + 1);
      }}
    />
  );
}

async function mount(html = '<p>Treść</p>', onProblem = vi.fn<(message: string) => void>()) {
  const editorRef: RefObject<Editor | null> = createRef<Editor | null>();
  const onChange = vi.fn();
  await render(
    <Host translator={translator} label={BODY_LABEL} initialHtml={html} editorRef={editorRef} onChange={onChange} onProblem={onProblem} />,
  );
  await settle();
  const toolbar = document.querySelector<HTMLElement>('[role="toolbar"]')!;
  const tool = (name: string) => button(name, toolbar);
  return { editor: editorRef.current!, editorRef, onChange, onProblem, toolbar, tool };
}

async function selectAll(editor: Editor) {
  await act(async () => {
    editor.commands.selectAll();
    await Promise.resolve();
  });
}

async function run(work: () => void) {
  await act(async () => {
    work();
    await Promise.resolve();
  });
}

/** Lets timers run until a condition holds (reading a file takes a few turns). */
async function until(condition: () => boolean) {
  for (let turn = 0; turn < 30 && !condition(); turn += 1) await settle();
}

describe('editor', () => {
  it('shows the initial content, labels the text area and hands the editor to the owner', async () => {
    const { editor } = await mount('<p>Dzień dobry</p>');
    expect(editor.getHTML()).toBe('<p>Dzień dobry</p>');
    const box = document.querySelector('[role="textbox"]')!;
    expect(box.getAttribute('aria-label')).toBe(BODY_LABEL);
    expect(box.getAttribute('aria-multiline')).toBe('true');
    expect(box.textContent).toBe('Dzień dobry');
  });

  it('tells the owner about every change of the content', async () => {
    const { editor, onChange } = await mount();
    await run(() => editor.commands.insertContent('x'));
    expect(onChange).toHaveBeenCalled();
  });
});

describe('formatting', () => {
  it('applies and removes the marks of the toolbar to the selection', async () => {
    const { editor, tool } = await mount();
    await selectAll(editor);
    await click(tool(t('editor.bold')));
    expect(editor.getHTML()).toContain('<strong>Treść</strong>');
    await settle();
    expect(tool(t('editor.bold')).getAttribute('aria-pressed')).toBe('true');
    await click(tool(t('editor.bold')));
    expect(editor.getHTML()).toBe('<p>Treść</p>');
    await click(tool(t('editor.italic')));
    await click(tool(t('editor.strike')));
    expect(editor.getHTML()).toMatch(/<em>.*<\/em>/);
    expect(editor.getHTML()).toMatch(/<s>/);
    await click(tool(t('editor.underline')));
    expect(editor.getHTML()).toMatch(/<u>/);
    await click(tool(t('editor.clearFormatting')));
    expect(editor.getHTML()).toBe('<p>Treść</p>');
  });

  it('turns the selection into lists, a quote and aligned text', async () => {
    const { editor, tool } = await mount();
    await selectAll(editor);
    await click(tool(t('editor.bulletList')));
    expect(editor.getHTML()).toContain('<ul>');
    await click(tool(t('editor.bulletList')));
    await click(tool(t('editor.numberedList')));
    expect(editor.getHTML()).toContain('<ol>');
    await click(tool(t('editor.numberedList')));
    await click(tool(t('editor.quote')));
    expect(editor.getHTML()).toContain('<blockquote>');
    await click(tool(t('editor.quote')));
    await click(tool(t('editor.alignCenter')));
    expect(editor.getHTML()).toContain('text-align: center');
    await click(tool(t('editor.alignRight')));
    expect(editor.getHTML()).toContain('text-align: right');
    await click(tool(t('editor.alignLeft')));
    expect(editor.getHTML()).toContain('text-align: left');
  });

  it('changes the style of the paragraph and goes back', async () => {
    const { editor } = await mount();
    const style = () => control(t('editor.textStyle')) as HTMLSelectElement;
    expect(style().value).toBe('0');
    await enter(style(), '2');
    expect(editor.getHTML()).toContain('<h2');
    await settle();
    expect(style().value).toBe('2');
    await enter(style(), '3');
    expect(editor.getHTML()).toContain('<h3');
    await settle();
    expect(style().value).toBe('3');
    await enter(style(), '0');
    expect(editor.getHTML()).toMatch(/^<p>Treść<\/p>/);
    expect(editor.getHTML()).not.toContain('<h');
  });

  it('colours the text from the list and takes the colour away again', async () => {
    const { editor } = await mount();
    await selectAll(editor);
    await enter(control(t('editor.textColor')), 'red');
    expect(editor.getHTML()).toContain('color:');
    await enter(control(t('editor.textColor')), 'default');
    expect(editor.getHTML()).not.toContain('color:');
    await enter(control(t('editor.textColor')), '');
    expect(editor.getHTML()).not.toContain('color:');
  });

  it('can undo and redo what was done', async () => {
    const { editor, tool } = await mount();
    expect(tool(t('editor.undo')).disabled).toBe(true);
    await selectAll(editor);
    await click(tool(t('editor.bold')));
    await settle();
    expect(tool(t('editor.undo')).disabled).toBe(false);
    await click(tool(t('editor.undo')));
    expect(editor.getHTML()).toBe('<p>Treść</p>');
    await settle();
    expect(tool(t('editor.redo')).disabled).toBe(false);
    await click(tool(t('editor.redo')));
    expect(editor.getHTML()).toContain('<strong>');
  });
});

describe('links', () => {
  const field = () => control(t('editor.linkAddress')) as HTMLInputElement;
  const form = () => field().closest('form')!;

  it('adds an address to the selection, completing a bare one with https', async () => {
    const { editor, tool } = await mount();
    await selectAll(editor);
    await click(tool(t('editor.link')));
    expect(field().value).toBe('');
    await enter(field(), ' example.pl/a ');
    await submit(form());
    expect(editor.getHTML()).toContain('href="https://example.pl/a"');
    expect(has(t('editor.linkAddress'))).toBe(false);
  });

  it('keeps an address that already has a scheme, shows the current one and removes it when emptied', async () => {
    const { editor, tool } = await mount();
    await selectAll(editor);
    await click(tool(t('editor.link')));
    await enter(field(), 'mailto:a@x.pl');
    await submit(form());
    expect(editor.getHTML()).toContain('href="mailto:a@x.pl"');
    await selectAll(editor);
    await click(tool(t('editor.link')));
    expect(field().value).toBe('mailto:a@x.pl');
    await enter(field(), '   ');
    await submit(form());
    expect(editor.getHTML()).not.toContain('<a');
  });

  it('closes the address form without a change when cancelled', async () => {
    const { editor, tool } = await mount();
    await click(tool(t('editor.link')));
    await click(button(t('editor.cancel')));
    expect(hasButton(t('editor.save'))).toBe(false);
    expect(editor.getHTML()).toBe('<p>Treść</p>');
  });
});

describe('tables', () => {
  it('inserts a table and offers actions on it only while the cursor is in it', async () => {
    const { editor, tool } = await mount();
    expect(() => control(t('editor.tableActions'))).toThrow();
    await click(tool(t('editor.insertTable')));
    await settle();
    expect(editor.getHTML()).toContain('<table');
    const rows = () => editor.getHTML().match(/<tr>/g)?.length ?? 0;
    const columns = () => (editor.getHTML().match(/<tr>(.*?)<\/tr>/)?.[1] ?? '').match(/<t[hd]/g)?.length ?? 0;
    expect(rows()).toBe(3);
    expect(control(t('editor.tableActions'))).toBeInstanceOf(HTMLSelectElement);
    const choose = async (id: string) => {
      await enter(control(t('editor.tableActions')), id);
      await settle();
    };
    await choose('addRow');
    expect(rows()).toBe(4);
    await choose('addColumn');
    expect(columns()).toBe(4);
    await choose('deleteRow');
    expect(rows()).toBe(3);
    await choose('deleteColumn');
    expect(columns()).toBe(3);
    await choose('');
    expect(rows()).toBe(3);
    await choose('deleteTable');
    expect(editor.getHTML()).not.toContain('<table');
    expect(() => control(t('editor.tableActions'))).toThrow();
  });
});

describe('pictures', () => {
  const png = (size = 8, name = 'logo.png', type = 'image/png') => new File([new Uint8Array(size)], name, { type });
  const pdf = () => new File(['x'], 'a.pdf', { type: 'application/pdf' });

  /** Makes every read of a file fail, as a file that disappeared would. */
  function failReading() {
    vi.spyOn(FileReader.prototype, 'readAsDataURL').mockImplementation(function (this: FileReader) {
      queueMicrotask(() => {
        this.onerror?.(new ProgressEvent('error') as never);
      });
    });
  }

  async function choose(files: File[]) {
    const input = document.querySelector<HTMLInputElement>('input[type="file"]')!;
    Object.defineProperty(input, 'files', { value: files, configurable: true });
    await act(async () => {
      input.dispatchEvent(new Event('change', { bubbles: true }));
      await Promise.resolve();
    });
  }

  it('opens the file chooser from the button', async () => {
    await mount();
    const input = document.querySelector<HTMLInputElement>('input[type="file"]')!;
    const opened = vi.spyOn(input, 'click').mockImplementation(() => undefined);
    await click(button(t('editor.insertImage')));
    expect(opened).toHaveBeenCalledTimes(1);
  });

  it('inserts a chosen picture as an inline image with its file name as the description', async () => {
    const { editor } = await mount();
    await choose([png()]);
    await until(() => editor.getHTML().includes('<img'));
    expect(editor.getHTML()).toMatch(/<img[^>]+src="data:image\/png;base64,/);
    expect(editor.getHTML()).toContain('alt="logo.png"');
  });

  it('reports a picture that is too large and ignores files that are not pictures', async () => {
    const { editor, onProblem } = await mount();
    await choose([png(MAX_INLINE_IMAGE_BYTES + 1)]);
    await until(() => onProblem.mock.calls.length > 0);
    expect(onProblem).toHaveBeenCalledWith(t('editor.imageTooLarge'));
    await choose([new File(['x'], 'a.txt', { type: 'text/plain' })]);
    await settle();
    expect(editor.getHTML()).not.toContain('<img');
    expect(onProblem).toHaveBeenCalledTimes(1);
  });

  it('reports a picture that could not be read', async () => {
    const { onProblem } = await mount();
    failReading();
    await choose([png()]);
    await until(() => onProblem.mock.calls.length > 0);
    expect(onProblem).toHaveBeenCalledWith(t('editor.imageFailed'));
  });

  it('takes pictures from the clipboard and from a drop, and leaves other content to the editor', async () => {
    const { editor, onProblem } = await mount();
    const props = editor.view.props;
    expect(props.handlePaste?.(editor.view, { clipboardData: { files: [png()] } } as never, null as never)).toBe(true);
    await until(() => editor.getHTML().includes('<img'));
    expect(editor.getHTML()).toContain('<img');
    expect(props.handlePaste?.(editor.view, { clipboardData: { files: [] } } as never, null as never)).toBe(false);
    expect(props.handlePaste?.(editor.view, {} as never, null as never)).toBe(false);
    expect(props.handlePaste?.(editor.view, { clipboardData: { files: [pdf()] } } as never, null as never)).toBe(false);
    expect(props.handleDrop?.(editor.view, { dataTransfer: { files: [png(8, 'drop.png')] } } as never, null as never, false)).toBe(true);
    await until(() => editor.getHTML().includes('alt="drop.png"'));
    expect(editor.getHTML()).toContain('alt="drop.png"');
    expect(props.handleDrop?.(editor.view, { dataTransfer: { files: [pdf()] } } as never, null as never, false)).toBe(false);
    expect(props.handleDrop?.(editor.view, {} as never, null as never, false)).toBe(false);
    expect(onProblem).not.toHaveBeenCalled();
  });

  it('reports a pasted or dropped picture that failed', async () => {
    const { editor, onProblem } = await mount();
    failReading();
    editor.view.props.handlePaste?.(editor.view, { clipboardData: { files: [png()] } } as never, null as never);
    editor.view.props.handleDrop?.(editor.view, { dataTransfer: { files: [png()] } } as never, null as never, false);
    await until(() => onProblem.mock.calls.length >= 2);
    expect(onProblem).toHaveBeenCalledTimes(2);
    expect(onProblem).toHaveBeenCalledWith(t('editor.imageFailed'));
  });

  it('ignores a paste before the owner holds the editor', async () => {
    const { editor, editorRef } = await mount('<p>x</p>');
    (editorRef as { current: Editor | null }).current = null;
    expect(editor.view.props.handlePaste?.(editor.view, { clipboardData: { files: [png()] } } as never, null as never)).toBe(false);
    expect(editor.view.props.handleDrop?.(editor.view, { dataTransfer: { files: [png()] } } as never, null as never, false)).toBe(false);
  });
});

describe('signature', () => {
  it('is one block that reads and writes a div with the signature class', async () => {
    const { editor } = await mount(`<p>Treść</p><div class="${SIGNATURE_CLASS}"><p>Jan</p></div>`);
    expect(editor.getHTML()).toBe(`<p>Treść</p><div class="${SIGNATURE_CLASS}"><p>Jan</p></div>`);
    expect(Signature.name).toBe('signature');
  });

  it('is added at the end, replaced by the signature of another sender and removed with an empty one', async () => {
    const { editor } = await mount();
    await run(() => {
      setSignature(editor, '<p>Jan</p>');
    });
    expect(editor.getHTML()).toContain(`<p>Treść</p><div class="${SIGNATURE_CLASS}"><p>Jan</p></div>`);
    await run(() => {
      setSignature(editor, '<p>Anna</p>');
    });
    expect(editor.getHTML()).toContain(`<div class="${SIGNATURE_CLASS}"><p>Anna</p></div>`);
    expect(editor.getHTML()).not.toContain('Jan');
    await run(() => {
      setSignature(editor, '  ');
    });
    expect(editor.getHTML()).not.toContain(SIGNATURE_CLASS);
    const before = editor.getHTML();
    await run(() => {
      setSignature(editor, '');
    });
    expect(editor.getHTML()).toBe(before);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
