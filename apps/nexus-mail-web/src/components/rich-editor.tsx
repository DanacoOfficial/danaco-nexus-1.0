// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/rich-editor.tsx
// Responsibility:   Implements rich-editor.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import { CATEGORY_COLORS, SIGNATURE_CLASS } from '@nexus-mail/domain';
import { Node } from '@tiptap/core';
import Image from '@tiptap/extension-image';
import { Table, TableCell, TableHeader, TableRow } from '@tiptap/extension-table';
import TextAlign from '@tiptap/extension-text-align';
import { Color, TextStyle } from '@tiptap/extension-text-style';
import { type Editor, EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { type RefObject, useState } from 'react';
import type { MessageKey } from '../i18n/messages';
import { MenuButton } from './menu-button';
import './rich-editor.css';

/** The signature block of the message: one node, so changing the sender replaces it instead of adding another. */
export const Signature = Node.create({
  name: 'signature',
  group: 'block',
  content: 'block+',
  defining: true,
  parseHTML() {
    return [{ tag: `div.${SIGNATURE_CLASS}` }];
  },
  renderHTML() {
    return ['div', { class: SIGNATURE_CLASS }, 0];
  },
});

/** Largest picture accepted into a message body; bigger ones are better sent as attachments. */
export const MAX_INLINE_IMAGE_BYTES = 5 * 1024 * 1024;

const TEXT_COLORS = ['red', 'orange', 'green', 'teal', 'blue', 'purple'] as const;

/** Replaces the signature block (or adds it at the end) with the signature of the chosen identity. */
export function setSignature(editor: Editor, html: string): void {
  let range: { from: number; to: number } | null = null;
  editor.state.doc.descendants((node, position) => {
    if (node.type.name === 'signature') range = { from: position, to: position + node.nodeSize };
    return false;
  });
  const block = html.trim() === '' ? '' : `<div class="${SIGNATURE_CLASS}">${html}</div>`;
  const chain = editor.chain();
  const found = range as { from: number; to: number } | null;
  if (found) chain.insertContentAt(found, block).run();
  else if (block) chain.insertContentAt(editor.state.doc.content.size, block).run();
}

function readImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      resolve(typeof reader.result === 'string' ? reader.result : '');
    };
    reader.onerror = () => {
      reject(new Error('image not read'));
    };
    reader.readAsDataURL(file);
  });
}

export interface RichEditorProps {
  t: Record<MessageKey, string>;
  initialHtml: string;
  editorRef: RefObject<Editor | null>;
  onChange: () => void;
  onProblem: (message: string) => void;
}

/** HTML editor of the composer (TipTap, ADR-0050): formatting, lists, links, tables, pictures, paste cleanup. */
export function RichEditor({ t, initialHtml, editorRef, onChange, onProblem }: RichEditorProps) {
  const [linking, setLinking] = useState(false);

  async function insertImages(editor: Editor, files: readonly File[]): Promise<boolean> {
    const images = files.filter((file) => /^image\/(png|jpe?g|gif|webp)$/.test(file.type));
    if (images.length === 0) return false;
    for (const file of images) {
      if (file.size > MAX_INLINE_IMAGE_BYTES) {
        onProblem(t.imageTooLarge);
        continue;
      }
      editor
        .chain()
        .focus()
        .setImage({ src: await readImage(file), alt: file.name })
        .run();
    }
    return true;
  }

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({ link: { openOnClick: false, autolink: true } }),
      Image.configure({ allowBase64: true, inline: true }),
      Table,
      TableRow,
      TableHeader,
      TableCell,
      TextAlign.configure({ types: ['paragraph', 'heading'] }),
      TextStyle,
      Color,
      Signature,
    ],
    content: initialHtml,
    editorProps: {
      attributes: {
        class: 'nm-editor',
        role: 'textbox',
        'aria-multiline': 'true',
        'aria-label': t.messageBody,
      },
      handlePaste: (_view, event) => {
        const files = [...(event.clipboardData?.files ?? [])];
        const current = editorRef.current;
        if (!current || files.length === 0) return false;
        void insertImages(current, files).catch(() => {
          onProblem(t.imageFailed);
        });
        return files.some((file) => file.type.startsWith('image/'));
      },
      handleDrop: (_view, event) => {
        const files = [...(event.dataTransfer?.files ?? [])];
        const current = editorRef.current;
        if (!current || !files.some((file) => file.type.startsWith('image/'))) return false;
        void insertImages(current, files).catch(() => {
          onProblem(t.imageFailed);
        });
        return true;
      },
    },
    onCreate: ({ editor: created }) => {
      editorRef.current = created;
    },
    onUpdate: onChange,
  });

  if (!editor) return <div className="nm-editor" aria-busy="true" />;
  editorRef.current = editor;

  const tool = (label: string, glyph: string, active: boolean, run: () => void, disabled = false) => (
    <button
      key={label}
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={active}
      disabled={disabled}
      className={`min-w-9 rounded-lg px-2 py-1 hover:bg-hover disabled:opacity-40 ${active ? 'bg-selected font-semibold' : ''}`}
      onClick={run}
    >
      <span aria-hidden="true">{glyph}</span>
    </button>
  );
  const chain = () => editor.chain().focus();

  return (
    <div className="flex flex-col gap-2">
      <div role="toolbar" aria-label={t.formatting} className="flex flex-wrap items-center gap-1">
        <select
          aria-label={t.textStyle}
          className="rounded-lg border border-line bg-canvas px-2 py-1"
          value={
            editor.isActive('heading', { level: 2 })
              ? '2'
              : editor.isActive('heading', { level: 3 })
                ? '3'
                : '0'
          }
          onChange={(event) => {
            const level = Number(event.target.value);
            if (level === 0) chain().setParagraph().run();
            else
              chain()
                .toggleHeading({ level: level as 2 | 3 })
                .run();
          }}
        >
          <option value="0">{t.styleParagraph}</option>
          <option value="2">{t.styleHeading}</option>
          <option value="3">{t.styleSubheading}</option>
        </select>
        {tool(t.bold, 'B', editor.isActive('bold'), () => chain().toggleBold().run())}
        {tool(t.italic, 'I', editor.isActive('italic'), () => chain().toggleItalic().run())}
        {tool(t.underline, 'U', editor.isActive('underline'), () => chain().toggleUnderline().run())}
        {tool(t.strike, 'S', editor.isActive('strike'), () => chain().toggleStrike().run())}
        <MenuButton
          label={t.textColor}
          items={[
            { id: 'default', label: t.colorDefault },
            ...TEXT_COLORS.map((name) => ({
              id: name,
              label: t[`color_${name}` as MessageKey],
              swatch: CATEGORY_COLORS[name],
            })),
          ]}
          onSelect={(id) => {
            if (id === 'default') chain().unsetColor().run();
            else
              chain()
                .setColor(CATEGORY_COLORS[id as (typeof TEXT_COLORS)[number]])
                .run();
          }}
        />
        {tool(t.bulletList, '•', editor.isActive('bulletList'), () => chain().toggleBulletList().run())}
        {tool(t.numberedList, '1.', editor.isActive('orderedList'), () => chain().toggleOrderedList().run())}
        {tool(t.quote, '"', editor.isActive('blockquote'), () => chain().toggleBlockquote().run())}
        {tool(t.alignLeft, '⇤', editor.isActive({ textAlign: 'left' }), () =>
          chain().setTextAlign('left').run(),
        )}
        {tool(t.alignCenter, '↔', editor.isActive({ textAlign: 'center' }), () =>
          chain().setTextAlign('center').run(),
        )}
        {tool(t.alignRight, '⇥', editor.isActive({ textAlign: 'right' }), () =>
          chain().setTextAlign('right').run(),
        )}
        {tool(t.link, 'Lk', editor.isActive('link'), () => {
          setLinking(true);
        })}
        {tool(t.insertTable, '▦', editor.isActive('table'), () =>
          chain().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run(),
        )}
        {editor.isActive('table') ? (
          <MenuButton
            label={t.tableActions}
            items={[
              { id: 'addRow', label: t.tableAddRow },
              { id: 'addColumn', label: t.tableAddColumn },
              { id: 'deleteRow', label: t.tableDeleteRow },
              { id: 'deleteColumn', label: t.tableDeleteColumn },
              { id: 'deleteTable', label: t.tableDelete, separatorBefore: true },
            ]}
            onSelect={(id) => {
              if (id === 'addRow') chain().addRowAfter().run();
              else if (id === 'addColumn') chain().addColumnAfter().run();
              else if (id === 'deleteRow') chain().deleteRow().run();
              else if (id === 'deleteColumn') chain().deleteColumn().run();
              else chain().deleteTable().run();
            }}
          />
        ) : null}
        <label className="cursor-pointer rounded-lg px-2 py-1 hover:bg-hover">
          <span>{t.insertImage}</span>
          <input
            type="file"
            accept="image/png,image/jpeg,image/gif,image/webp"
            multiple
            className="nm-sr-only"
            onChange={(event) => {
              const files = [...(event.target.files ?? [])];
              event.target.value = '';
              void insertImages(editor, files).catch(() => {
                onProblem(t.imageFailed);
              });
            }}
          />
        </label>
        {tool(t.undo, '↶', false, () => chain().undo().run(), !editor.can().undo())}
        {tool(t.redo, '↷', false, () => chain().redo().run(), !editor.can().redo())}
        {tool(t.clearFormatting, 'Tx', false, () => chain().unsetAllMarks().clearNodes().run())}
      </div>
      {linking ? (
        <form
          className="flex items-center gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            const submitted = new FormData(event.currentTarget).get('address');
            const address = typeof submitted === 'string' ? submitted.trim() : '';
            if (address === '') chain().unsetLink().run();
            else
              chain()
                .extendMarkRange('link')
                .setLink({ href: /^[a-z]+:/i.test(address) ? address : `https://${address}` })
                .run();
            setLinking(false);
          }}
        >
          <label className="flex items-center gap-2">
            <span>{t.linkAddress}</span>
            <input
              name="address"
              data-autofocus
              defaultValue={String(editor.getAttributes('link')['href'] ?? '')}
              className="rounded-lg border border-line bg-canvas px-2 py-1"
            />
          </label>
          <button type="submit" className="rounded-lg px-3 py-1 font-semibold text-accent">
            {t.save}
          </button>
          <button
            type="button"
            className="rounded-lg px-3 py-1"
            onClick={() => {
              setLinking(false);
            }}
          >
            {t.cancel}
          </button>
        </form>
      ) : null}
      <EditorContent editor={editor} />
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
