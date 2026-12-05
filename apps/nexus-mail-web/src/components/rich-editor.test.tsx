// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/rich-editor.test.tsx
// Responsibility:   Implements rich-editor.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import { SIGNATURE_CLASS } from '@nexus-mail/domain';
import type { Editor } from '@tiptap/core';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { type ComponentProps, createRef, type RefObject, useState } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { messages } from '../i18n/messages';
import { MAX_INLINE_IMAGE_BYTES, RichEditor, setSignature, Signature } from './rich-editor';

const t = messages('pl');

beforeAll(() => {
  // jsdom has no layout; ProseMirror asks for rectangles when it scrolls the selection into view.
  const rect = { x: 0, y: 0, top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0, toJSON: () => ({}) };
  Range.prototype.getBoundingClientRect = () => rect as DOMRect;
  Range.prototype.getClientRects = () => ({ length: 0, item: () => null, [Symbol.iterator]: function* () {} }) as unknown as DOMRectList;
  Element.prototype.scrollIntoView = () => undefined;
  document.elementFromPoint = () => null;
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

/** The parent component in the app re-renders the editor at every change of the content; so does this stand-in. */
function Host(props: Omit<ComponentProps<typeof RichEditor>, 't'>) {
  const [, setChanges] = useState(0);
  return (
    <RichEditor
      {...props}
      t={t}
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
  const view = render(<Host initialHtml={html} editorRef={editorRef} onChange={onChange} onProblem={onProblem} />);
  const toolbar = await screen.findByRole('toolbar', { name: t.formatting });
  const editor = editorRef.current!;
  return { ...view, editor, onChange, onProblem, toolbar, tool: (label: string) => within(toolbar).getByRole('button', { name: label }) };
}

function selectAll(editor: Editor) {
  act(() => {
    editor.commands.selectAll();
  });
}

const click = (button: HTMLElement) => {
  act(() => {
    fireEvent.click(button);
  });
};

describe('editor', () => {
  it('shows the initial content, labels the text area and hands the editor to the owner', async () => {
    const { editor } = await mount('<p>Dzień dobry</p>');
    expect(editor.getHTML()).toBe('<p>Dzień dobry</p>');
    const box = screen.getByRole('textbox', { name: t.messageBody });
    expect(box.getAttribute('aria-multiline')).toBe('true');
    expect(box.textContent).toBe('Dzień dobry');
  });

  it('tells the owner about every change of the content', async () => {
    const { editor, onChange } = await mount();
    act(() => {
      editor.commands.insertContent('x');
    });
    expect(onChange).toHaveBeenCalled();
  });
});

describe('formatting', () => {
  it('applies and removes the marks of the toolbar to the selection', async () => {
    const { editor, tool } = await mount();
    selectAll(editor);
    click(tool(t.bold));
    expect(editor.getHTML()).toContain('<strong>Treść</strong>');
    await waitFor(() => {
      expect(tool(t.bold).getAttribute('aria-pressed')).toBe('true');
    });
    click(tool(t.bold));
    expect(editor.getHTML()).toBe('<p>Treść</p>');
    click(tool(t.italic));
    click(tool(t.strike));
    expect(editor.getHTML()).toMatch(/<em>.*<\/em>/);
    expect(editor.getHTML()).toMatch(/<s>/);
    click(tool(t.underline));
    expect(editor.getHTML()).toMatch(/<u>/);
    click(tool(t.clearFormatting));
    expect(editor.getHTML()).toBe('<p>Treść</p>');
  });

  it('turns the selection into lists, a quote and aligned text', async () => {
    const { editor, tool } = await mount();
    selectAll(editor);
    click(tool(t.bulletList));
    expect(editor.getHTML()).toContain('<ul>');
    click(tool(t.bulletList));
    click(tool(t.numberedList));
    expect(editor.getHTML()).toContain('<ol>');
    click(tool(t.numberedList));
    click(tool(t.quote));
    expect(editor.getHTML()).toContain('<blockquote>');
    click(tool(t.quote));
    click(tool(t.alignCenter));
    expect(editor.getHTML()).toContain('text-align: center');
    click(tool(t.alignRight));
    expect(editor.getHTML()).toContain('text-align: right');
    click(tool(t.alignLeft));
    expect(editor.getHTML()).toContain('text-align: left');
  });

  it('changes the style of the paragraph and goes back', async () => {
    const { editor } = await mount();
    const select = screen.getByRole('combobox', { name: t.textStyle }) as HTMLSelectElement;
    expect(select.value).toBe('0');
    fireEvent.change(select, { target: { value: '2' } });
    expect(editor.getHTML()).toContain('<h2');
    await waitFor(() => {
      expect((screen.getByRole('combobox', { name: t.textStyle }) as HTMLSelectElement).value).toBe('2');
    });
    fireEvent.change(screen.getByRole('combobox', { name: t.textStyle }), { target: { value: '3' } });
    expect(editor.getHTML()).toContain('<h3');
    await waitFor(() => {
      expect((screen.getByRole('combobox', { name: t.textStyle }) as HTMLSelectElement).value).toBe('3');
    });
    fireEvent.change(screen.getByRole('combobox', { name: t.textStyle }), { target: { value: '0' } });
    expect(editor.getHTML()).toMatch(/^<p>Treść<\/p>/);
    expect(editor.getHTML()).not.toContain('<h');
  });

  it('colours the text from the menu and takes the colour away again', async () => {
    const { editor, toolbar } = await mount();
    selectAll(editor);
    click(within(toolbar).getByRole('button', { name: t.textColor }));
    click(screen.getByRole('menuitem', { name: t.color_red }));
    expect(editor.getHTML()).toContain('color:');
    click(within(toolbar).getByRole('button', { name: t.textColor }));
    click(screen.getByRole('menuitem', { name: t.colorDefault }));
    expect(editor.getHTML()).not.toContain('color:');
  });

  it('can undo and redo what was done', async () => {
    const { editor, tool } = await mount();
    expect((tool(t.undo) as HTMLButtonElement).disabled).toBe(true);
    selectAll(editor);
    click(tool(t.bold));
    await waitFor(() => {
      expect((tool(t.undo) as HTMLButtonElement).disabled).toBe(false);
    });
    click(tool(t.undo));
    expect(editor.getHTML()).toBe('<p>Treść</p>');
    await waitFor(() => {
      expect((tool(t.redo) as HTMLButtonElement).disabled).toBe(false);
    });
    click(tool(t.redo));
    expect(editor.getHTML()).toContain('<strong>');
  });
});

describe('links', () => {
  it('adds an address to the selection, completing a bare one with https', async () => {
    const { editor, tool } = await mount();
    selectAll(editor);
    click(tool(t.link));
    const field = screen.getByLabelText(t.linkAddress) as HTMLInputElement;
    expect(field.value).toBe('');
    fireEvent.change(field, { target: { value: ' example.pl/a ' } });
    fireEvent.submit(field.closest('form')!);
    expect(editor.getHTML()).toContain('href="https://example.pl/a"');
    expect(screen.queryByLabelText(t.linkAddress)).toBeNull();
  });

  it('keeps an address that already has a scheme, shows the current one and removes it when emptied', async () => {
    const { editor, tool } = await mount();
    selectAll(editor);
    click(tool(t.link));
    fireEvent.change(screen.getByLabelText(t.linkAddress), { target: { value: 'mailto:a@x.pl' } });
    fireEvent.submit(screen.getByLabelText(t.linkAddress).closest('form')!);
    expect(editor.getHTML()).toContain('href="mailto:a@x.pl"');
    selectAll(editor);
    click(tool(t.link));
    expect((screen.getByLabelText(t.linkAddress) as HTMLInputElement).value).toBe('mailto:a@x.pl');
    fireEvent.change(screen.getByLabelText(t.linkAddress), { target: { value: '   ' } });
    fireEvent.submit(screen.getByLabelText(t.linkAddress).closest('form')!);
    expect(editor.getHTML()).not.toContain('<a');
  });

  it('closes the address form without a change when cancelled', async () => {
    const { editor, tool } = await mount();
    click(tool(t.link));
    click(screen.getByRole('button', { name: t.cancel }));
    expect(screen.queryByLabelText(t.linkAddress)).toBeNull();
    expect(editor.getHTML()).toBe('<p>Treść</p>');
  });
});

describe('tables', () => {
  it('inserts a table and offers actions on it only while the cursor is in it', async () => {
    const { editor, toolbar, tool } = await mount();
    expect(within(toolbar).queryByRole('button', { name: t.tableActions })).toBeNull();
    click(tool(t.insertTable));
    expect(editor.getHTML()).toContain('<table');
    expect(editor.getHTML().match(/<tr>/g)).toHaveLength(3);
    const rows = () => editor.getHTML().match(/<tr>/g)?.length ?? 0;
    const columns = () => (editor.getHTML().match(/<tr>(.*?)<\/tr>/)?.[1] ?? '').match(/<t[hd]/g)?.length ?? 0;
    const choose = async (label: string) => {
      click(await within(toolbar).findByRole('button', { name: t.tableActions }));
      click(screen.getByRole('menuitem', { name: label }));
    };
    await choose(t.tableAddRow);
    expect(rows()).toBe(4);
    await choose(t.tableAddColumn);
    expect(columns()).toBe(4);
    await choose(t.tableDeleteRow);
    expect(rows()).toBe(3);
    await choose(t.tableDeleteColumn);
    expect(columns()).toBe(3);
    await choose(t.tableDelete);
    expect(editor.getHTML()).not.toContain('<table');
    await waitFor(() => {
      expect(within(toolbar).queryByRole('button', { name: t.tableActions })).toBeNull();
    });
  });
});

describe('pictures', () => {
  const png = (size = 8, name = 'logo.png', type = 'image/png') => new File([new Uint8Array(size)], name, { type });

  /** Makes every read of a file fail, as a file that disappeared would. */
  function failReading() {
    vi.spyOn(FileReader.prototype, 'readAsDataURL').mockImplementation(function (this: FileReader) {
      queueMicrotask(() => {
        this.onerror?.(new ProgressEvent('error') as never);
      });
    });
  }

  function choose(files: File[]) {
    const input = screen.getByLabelText(t.insertImage) as HTMLInputElement;
    fireEvent.change(input, { target: { files } });
  }

  it('inserts a chosen picture as an inline image with its file name as the description', async () => {
    const { editor } = await mount();
    choose([png()]);
    await waitFor(() => {
      expect(editor.getHTML()).toMatch(/<img[^>]+src="data:image\/png;base64,/);
    });
    expect(editor.getHTML()).toContain('alt="logo.png"');
  });

  it('reports a picture that is too large and ignores files that are not pictures', async () => {
    const { editor, onProblem } = await mount();
    choose([png(MAX_INLINE_IMAGE_BYTES + 1)]);
    await waitFor(() => {
      expect(onProblem).toHaveBeenCalledWith(t.imageTooLarge);
    });
    choose([new File(['x'], 'a.txt', { type: 'text/plain' })]);
    expect(editor.getHTML()).not.toContain('<img');
    expect(onProblem).toHaveBeenCalledTimes(1);
  });

  it('reports a picture that could not be read', async () => {
    const { onProblem } = await mount();
    failReading();
    choose([png()]);
    await waitFor(() => {
      expect(onProblem).toHaveBeenCalledWith(t.imageFailed);
    });
  });

  it('takes pictures from the clipboard and from a drop, and leaves other content to the editor', async () => {
    const { editor, onProblem } = await mount();
    const props = editor.view.props;
    const pasteImage = props.handlePaste?.(editor.view, { clipboardData: { files: [png()] } } as never, null as never);
    expect(pasteImage).toBe(true);
    await waitFor(() => {
      expect(editor.getHTML()).toContain('<img');
    });
    expect(props.handlePaste?.(editor.view, { clipboardData: { files: [] } } as never, null as never)).toBe(false);
    expect(props.handlePaste?.(editor.view, {} as never, null as never)).toBe(false);
    const pasteFile = props.handlePaste?.(editor.view, { clipboardData: { files: [new File(['x'], 'a.pdf', { type: 'application/pdf' })] } } as never, null as never);
    expect(pasteFile).toBe(false);
    expect(props.handleDrop?.(editor.view, { dataTransfer: { files: [png(8, 'drop.png')] } } as never, null as never, false)).toBe(true);
    await waitFor(() => {
      expect(editor.getHTML()).toContain('alt="drop.png"');
    });
    expect(props.handleDrop?.(editor.view, { dataTransfer: { files: [new File(['x'], 'a.pdf', { type: 'application/pdf' })] } } as never, null as never, false)).toBe(false);
    expect(props.handleDrop?.(editor.view, {} as never, null as never, false)).toBe(false);
    expect(onProblem).not.toHaveBeenCalled();
  });

  it('reports a pasted or dropped picture that failed', async () => {
    const { editor, onProblem } = await mount();
    failReading();
    editor.view.props.handlePaste?.(editor.view, { clipboardData: { files: [png()] } } as never, null as never);
    editor.view.props.handleDrop?.(editor.view, { dataTransfer: { files: [png()] } } as never, null as never, false);
    await waitFor(() => {
      expect(onProblem).toHaveBeenCalledTimes(2);
    });
    expect(onProblem).toHaveBeenCalledWith(t.imageFailed);
  });

  it('ignores a paste before the parent component holds the editor', async () => {
    const { editor, editorRef } = await mountWithRef();
    (editorRef as { current: Editor | null }).current = null;
    expect(editor.view.props.handlePaste?.(editor.view, { clipboardData: { files: [png()] } } as never, null as never)).toBe(false);
    expect(editor.view.props.handleDrop?.(editor.view, { dataTransfer: { files: [png()] } } as never, null as never, false)).toBe(false);
  });

  async function mountWithRef() {
    const editorRef: RefObject<Editor | null> = createRef<Editor | null>();
    render(<RichEditor t={t} initialHtml="<p>x</p>" editorRef={editorRef} onChange={vi.fn()} onProblem={vi.fn()} />);
    await screen.findByRole('toolbar', { name: t.formatting });
    return { editor: editorRef.current!, editorRef };
  }
});

describe('signature', () => {
  it('is one block that reads and writes a div with the signature class', async () => {
    const { editor } = await mount(`<p>Treść</p><div class="${SIGNATURE_CLASS}"><p>Jan</p></div>`);
    expect(editor.getHTML()).toBe(`<p>Treść</p><div class="${SIGNATURE_CLASS}"><p>Jan</p></div>`);
    expect(Signature.name).toBe('signature');
  });

  it('is added at the end, replaced by the signature of another sender and removed with an empty one', async () => {
    const { editor } = await mount();
    act(() => {
      setSignature(editor, '<p>Jan</p>');
    });
    expect(editor.getHTML()).toContain(`<p>Treść</p><div class="${SIGNATURE_CLASS}"><p>Jan</p></div>`);
    act(() => {
      setSignature(editor, '<p>Anna</p>');
    });
    expect(editor.getHTML()).toContain(`<div class="${SIGNATURE_CLASS}"><p>Anna</p></div>`);
    expect(editor.getHTML()).not.toContain('Jan');
    act(() => {
      setSignature(editor, '  ');
    });
    expect(editor.getHTML()).not.toContain(SIGNATURE_CLASS);
    const before = editor.getHTML();
    act(() => {
      setSignature(editor, '');
    });
    expect(editor.getHTML()).toBe(before);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
