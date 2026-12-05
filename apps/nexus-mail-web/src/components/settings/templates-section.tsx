// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/settings/templates-section.tsx
// Responsibility:   Implements templates-section.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import { htmlToText, sanitizeOutgoingHtml, TEMPLATE_VARIABLES, textToHtml } from '@nexus-mail/domain';
import type { MailTemplate } from '@nexus-mail/jmap-client';
import type { Editor } from '@tiptap/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { insertBrandFooter } from '../../client/brand-footer';
import { RichEditor } from '../rich-editor';
import type { SettingsContext } from './context';

const field = 'rounded-lg border border-line bg-canvas px-3 py-2';

function TemplateForm({
  ctx,
  template,
  onSaved,
}: {
  ctx: SettingsContext;
  template: MailTemplate | null;
  onSaved: () => void;
}) {
  const { t } = ctx;
  const editorRef = useRef<Editor | null>(null);
  const [name, setName] = useState(template?.name ?? '');
  const [problem, setProblem] = useState<string | null>(null);

  async function save() {
    if (!name.trim()) {
      setProblem(t.templateNameEmpty);
      return;
    }
    const html = sanitizeOutgoingHtml(editorRef.current?.getHTML() ?? '', window);
    try {
      await ctx.templates.save({ name: name.trim(), text: htmlToText(html, window), html }, template?.id);
      onSaved();
    } catch {
      setProblem(t.saveFailed);
    }
  }

  return (
    <form
      className="flex flex-col gap-3 rounded-xl border border-line p-4"
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <label className="flex flex-col gap-1">
        <span className="text-muted">{t.templateName}</span>
        <input
          className={field}
          value={name}
          onChange={(event) => {
            setName(event.target.value);
          }}
        />
      </label>
      <p className="text-muted">
        {t.templateVariables}: {TEMPLATE_VARIABLES.map((variable) => `{{${variable}}}`).join(' ')}
      </p>
      <RichEditor
        t={t}
        initialHtml={template ? (template.html ?? textToHtml(template.text)) : '<p></p>'}
        editorRef={editorRef}
        onChange={() => {
          setProblem(null);
        }}
        onProblem={setProblem}
      />
      <button
        type="button"
        className="self-start rounded-lg border border-line px-3 py-1 font-semibold"
        onClick={() => {
          const editor = editorRef.current;
          if (!editor) return;
          void insertBrandFooter(editor, t.brandFooterText).then((inserted) => {
            if (!inserted) setProblem(t.saveFailed);
          });
        }}
      >
        {t.insertBrandFooter}
      </button>
      {problem ? (
        <p role="alert" className="text-danger">
          {problem}
        </p>
      ) : null}
      <button
        type="submit"
        className="self-start rounded-xl bg-accent px-5 py-2 font-semibold text-on-accent"
      >
        {t.save}
      </button>
    </form>
  );
}

/** Templates: ready-made messages the composer inserts, with variables for the name, date and recipient. */
export function TemplatesSection(ctx: SettingsContext) {
  const { t } = ctx;
  const [list, setList] = useState<MailTemplate[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const load = useCallback(() => {
    setEditing(null);
    ctx.templates.list().then(setList, () => {
      setFailed(true);
    });
  }, [ctx.templates]);
  useEffect(load, [load]);

  if (failed)
    return (
      <p role="alert" className="text-danger">
        {t.error}
      </p>
    );
  if (!list)
    return (
      <p role="status" className="text-muted">
        {t.loading}
      </p>
    );
  const current = list.find((entry) => entry.id === editing) ?? null;
  return (
    <div className="flex flex-col gap-4">
      {list.length === 0 ? <p className="text-muted">{t.noTemplates}</p> : null}
      <ul className="flex flex-col divide-y divide-line rounded-xl border border-line">
        {list.map((template) => (
          <li key={template.id} className="flex items-center gap-3 px-3 py-2">
            <span className="min-w-0 flex-1 truncate">{template.name}</span>
            <button
              type="button"
              className="rounded-lg px-3 py-1 text-accent hover:bg-hover"
              onClick={() => {
                setEditing(template.id);
              }}
            >
              {t.edit}
              <span className="nm-sr-only"> {template.name}</span>
            </button>
            <button
              type="button"
              className="rounded-lg px-3 py-1 text-danger hover:bg-hover"
              onClick={() => {
                ctx.templates.remove(template.id).then(load, () => {
                  setFailed(true);
                });
              }}
            >
              {t.delete}
              <span className="nm-sr-only"> {template.name}</span>
            </button>
          </li>
        ))}
      </ul>
      <button
        type="button"
        className="self-start rounded-lg px-3 py-2 font-semibold text-accent hover:bg-hover"
        onClick={() => {
          setEditing('new');
        }}
      >
        {t.addTemplate}
      </button>
      {editing === 'new' ? (
        <TemplateForm key="new" ctx={ctx} template={null} onSaved={load} />
      ) : current ? (
        <TemplateForm key={current.id} ctx={ctx} template={current} onSaved={load} />
      ) : null}
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
