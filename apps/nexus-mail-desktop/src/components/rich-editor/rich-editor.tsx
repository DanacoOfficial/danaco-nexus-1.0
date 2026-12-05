// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/components/rich-editor/rich-editor.tsx
// Responsibility:   Implements rich-editor.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { type RefObject, useRef, useState } from 'react';
import { Button, Input, Select } from '@nexus-mail/design-system/web';
import { CATEGORY_COLORS, SIGNATURE_CLASS } from '@nexus-mail/domain';
import type { ClientTranslator } from '@nexus-mail/client-core';
import { Node } from '@tiptap/core';
import Image from '@tiptap/extension-image';
import { Table, TableCell, TableHeader, TableRow } from '@tiptap/extension-table';
import TextAlign from '@tiptap/extension-text-align';
import { Color, TextStyle } from '@tiptap/extension-text-style';
import { type Editor, EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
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
  const found = range as { from: number; to: number } | null;
  if (found) editor.chain().insertContentAt(found, block).run();
  else if (block) editor.chain().insertContentAt(editor.state.doc.content.size, block).run();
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

export interface RichEditorOptions {
  translator: ClientTranslator;
  label: string;
  initialHtml: string;
  editorRef: RefObject<Editor | null>;
  onChange: () => void;
  onProblem: (message: string) => void;
}

async function insertImages(
  editor: Editor,
  files: readonly File[],
  translator: ClientTranslator,
  onProblem: (message: string) => void,
): Promise<boolean> {
  const images = files.filter((file) => /^image\/(png|jpe?g|gif|webp)$/.test(file.type));
  if (images.length === 0) return false;
  for (const file of images) {
    if (file.size > MAX_INLINE_IMAGE_BYTES) {
      onProblem(translator.t('editor.imageTooLarge'));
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

/** The editing engine of the message window (TipTap, as in the webmail): formatting, lists, links, tables, pictures, paste cleanup. */
export function useRichEditor({
  translator,
  label,
  initialHtml,
  editorRef,
  onChange,
  onProblem,
}: RichEditorOptions): Editor | null {
  const t = translator.t;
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
      attributes: { role: 'textbox', 'aria-multiline': 'true', 'aria-label': label },
      handlePaste: (_view, event) => {
        const files = [...(event.clipboardData?.files ?? [])];
        const current = editorRef.current;
        if (!current || files.length === 0) return false;
        void insertImages(current, files, translator, onProblem).catch(() => {
          onProblem(t('editor.imageFailed'));
        });
        return files.some((file) => file.type.startsWith('image/'));
      },
      handleDrop: (_view, event) => {
        const files = [...(event.dataTransfer?.files ?? [])];
        const current = editorRef.current;
        if (!current || !files.some((file) => file.type.startsWith('image/'))) return false;
        void insertImages(current, files, translator, onProblem).catch(() => {
          onProblem(t('editor.imageFailed'));
        });
        return true;
      },
    },
    onCreate: ({ editor: created }) => {
      editorRef.current = created;
    },
    onUpdate: onChange,
  });
  if (editor) editorRef.current = editor;
  return editor;
}

/** Formatting tools of the editor; the message window puts them in the toolbar slot of the `Editor` layout. */
export function RichToolbar({
  editor,
  translator,
  onProblem,
}: {
  editor: Editor;
  translator: ClientTranslator;
  onProblem: (message: string) => void;
}) {
  const t = translator.t;
  const [linking, setLinking] = useState(false);
  const imageInput = useRef<HTMLInputElement>(null);
  const chain = () => editor.chain().focus();
  const tool = (name: string, glyph: string, active: boolean, run: () => void, disabled = false) => (
    <Button
      key={name}
      size="sm"
      variant={active ? 'primary' : 'ghost'}
      aria-label={name}
      title={name}
      aria-pressed={active}
      disabled={disabled}
      onClick={run}
    >
      {glyph}
    </Button>
  );
  const styleValue = editor.isActive('heading', { level: 2 })
    ? '2'
    : editor.isActive('heading', { level: 3 })
      ? '3'
      : '0';

  return (
    <div className="rich-editor-toolbar">
      <div role="toolbar" aria-label={t('editor.formatting')} className="rich-editor-tools">
        <Select
          label={t('editor.textStyle')}
          value={styleValue}
          options={[
            { value: '0', label: t('editor.styleParagraph') },
            { value: '2', label: t('editor.styleHeading') },
            { value: '3', label: t('editor.styleSubheading') },
          ]}
          onChange={(event) => {
            const level = Number(event.target.value);
            if (level === 0) chain().setParagraph().run();
            else
              chain()
                .toggleHeading({ level: level as 2 | 3 })
                .run();
          }}
        />
        {tool(t('editor.bold'), 'B', editor.isActive('bold'), () => chain().toggleBold().run())}
        {tool(t('editor.italic'), 'I', editor.isActive('italic'), () => chain().toggleItalic().run())}
        {tool(t('editor.underline'), 'U', editor.isActive('underline'), () =>
          chain().toggleUnderline().run(),
        )}
        {tool(t('editor.strike'), 'S', editor.isActive('strike'), () => chain().toggleStrike().run())}
        <Select
          label={t('editor.textColor')}
          value=""
          options={[
            { value: '', label: t('editor.textColor') },
            { value: 'default', label: t('editor.colorDefault') },
            ...TEXT_COLORS.map((name) => ({ value: name, label: t(`editor.color_${name}`) })),
          ]}
          onChange={(event) => {
            const chosen = event.target.value;
            if (chosen === 'default') chain().unsetColor().run();
            else if (chosen !== '')
              chain()
                .setColor(CATEGORY_COLORS[chosen as (typeof TEXT_COLORS)[number]])
                .run();
          }}
        />
        {tool(t('editor.bulletList'), '•', editor.isActive('bulletList'), () =>
          chain().toggleBulletList().run(),
        )}
        {tool(t('editor.numberedList'), '1.', editor.isActive('orderedList'), () =>
          chain().toggleOrderedList().run(),
        )}
        {tool(t('editor.quote'), '"', editor.isActive('blockquote'), () => chain().toggleBlockquote().run())}
        {tool(t('editor.alignLeft'), '⇤', editor.isActive({ textAlign: 'left' }), () =>
          chain().setTextAlign('left').run(),
        )}
        {tool(t('editor.alignCenter'), '↔', editor.isActive({ textAlign: 'center' }), () =>
          chain().setTextAlign('center').run(),
        )}
        {tool(t('editor.alignRight'), '⇥', editor.isActive({ textAlign: 'right' }), () =>
          chain().setTextAlign('right').run(),
        )}
        {tool(t('editor.link'), 'Lk', editor.isActive('link'), () => {
          setLinking(true);
        })}
        {tool(t('editor.insertTable'), '▦', editor.isActive('table'), () =>
          chain().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run(),
        )}
        {editor.isActive('table') ? (
          <Select
            label={t('editor.tableActions')}
            value=""
            options={[
              { value: '', label: t('editor.tableActions') },
              { value: 'addRow', label: t('editor.tableAddRow') },
              { value: 'addColumn', label: t('editor.tableAddColumn') },
              { value: 'deleteRow', label: t('editor.tableDeleteRow') },
              { value: 'deleteColumn', label: t('editor.tableDeleteColumn') },
              { value: 'deleteTable', label: t('editor.tableDelete') },
            ]}
            onChange={(event) => {
              const id = event.target.value;
              if (id === 'addRow') chain().addRowAfter().run();
              else if (id === 'addColumn') chain().addColumnAfter().run();
              else if (id === 'deleteRow') chain().deleteRow().run();
              else if (id === 'deleteColumn') chain().deleteColumn().run();
              else if (id === 'deleteTable') chain().deleteTable().run();
            }}
          />
        ) : null}
        <input
          ref={imageInput}
          type="file"
          accept="image/png,image/jpeg,image/gif,image/webp"
          multiple
          hidden
          onChange={(event) => {
            const files = [...(event.target.files ?? [])];
            event.target.value = '';
            void insertImages(editor, files, translator, onProblem).catch(() => {
              onProblem(t('editor.imageFailed'));
            });
          }}
        />
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            imageInput.current?.click();
          }}
        >
          {t('editor.insertImage')}
        </Button>
        {tool(t('editor.undo'), '↶', false, () => chain().undo().run(), !editor.can().undo())}
        {tool(t('editor.redo'), '↷', false, () => chain().redo().run(), !editor.can().redo())}
        {tool(t('editor.clearFormatting'), 'Tx', false, () => chain().unsetAllMarks().clearNodes().run())}
      </div>
      {linking ? (
        <form
          className="rich-editor-link"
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
          <Input
            label={t('editor.linkAddress')}
            name="address"
            autoFocus
            defaultValue={String(editor.getAttributes('link')['href'] ?? '')}
          />
          <Button type="submit" variant="primary" size="sm">
            {t('editor.save')}
          </Button>
          <Button
            size="sm"
            onClick={() => {
              setLinking(false);
            }}
          >
            {t('editor.cancel')}
          </Button>
        </form>
      ) : null}
    </div>
  );
}

/** The editable surface with the formatting tools above it, for forms that have no `Editor` layout (signatures, templates, notes). */
export function RichEditor(options: RichEditorOptions) {
  const editor = useRichEditor(options);
  if (!editor) return <div className="rich-editor" aria-busy="true" />;
  return (
    <div className="rich-editor">
      <RichToolbar editor={editor} translator={options.translator} onProblem={options.onProblem} />
      <EditorContent editor={editor} className="rich-editor-content" />
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
