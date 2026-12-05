// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/components/templates-panel/templates-panel.tsx
// Responsibility:   Implements templates-panel.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useCallback, useEffect, useRef, useState } from 'react';
import { Button, ConfirmAction, EmptyState, Input } from '@nexus-mail/design-system/web';
import { describeError } from '@nexus-mail/client-core';
import './templates-panel.css';
import { htmlToText, sanitizeOutgoingHtml, TEMPLATE_VARIABLES, textToHtml } from '@nexus-mail/domain';
import { type MailTemplate, TemplatesApi } from '@nexus-mail/jmap-client';
import type { Editor } from '@tiptap/react';
import { useApp } from '../../app-context.js';
import { RichEditor } from '../rich-editor/rich-editor.js';

function TemplateForm(props: {
  api: TemplatesApi;
  template: MailTemplate | null;
  onSaved: () => void;
  onCancel: () => void;
}) {
  const { translator } = useApp();
  const t = translator.t;
  const { template } = props;
  const editorRef = useRef<Editor | null>(null);
  const [name, setName] = useState(template?.name ?? '');
  const [problem, setProblem] = useState<string | null>(null);

  const save = async () => {
    if (name.trim() === '') {
      setProblem(t('templates.nameEmpty'));
      return;
    }
    const html = sanitizeOutgoingHtml(editorRef.current?.getHTML() ?? '', window);
    try {
      await props.api.save({ name: name.trim(), text: htmlToText(html, window), html }, template?.id);
      props.onSaved();
    } catch {
      setProblem(t('templates.saveFailed'));
    }
  };

  return (
    <form
      className="templates-panel-form"
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <Input
        label={t('templates.name')}
        value={name}
        onChange={(event) => {
          setName(event.target.value);
        }}
      />
      <p className="templates-panel-variables">
        {t('templates.variables')}: {TEMPLATE_VARIABLES.map((variable) => `{{${variable}}}`).join(' ')}
      </p>
      <RichEditor
        translator={translator}
        label={t('templates.name')}
        initialHtml={template ? (template.html ?? textToHtml(template.text)) : '<p></p>'}
        editorRef={editorRef}
        onChange={() => {
          setProblem(null);
        }}
        onProblem={setProblem}
      />
      {problem ? (
        <p role="alert" className="templates-panel-problem">
          {problem}
        </p>
      ) : null}
      <div className="templates-panel-actions">
        <Button type="submit" variant="primary">
          {t('actions.save')}
        </Button>
        <Button onClick={props.onCancel}>{t('actions.cancel')}</Button>
      </div>
    </form>
  );
}

/** Templates: ready-made messages the message window inserts, with variables for the name, date and recipient. */
export function TemplatesPanel() {
  const { ownAccount, translator } = useApp();
  const t = translator.t;
  const [api, setApi] = useState<TemplatesApi | null>(null);
  const [list, setList] = useState<MailTemplate[] | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);

  const load = useCallback(() => {
    setEditing(null);
    void TemplatesApi.open(ownAccount.client).then(
      (opened) => {
        setApi(opened);
        return opened.list().then(setList);
      },
      (error: unknown) => {
        const human = describeError(error);
        setFailed(t(human.key, human.params));
      },
    );
  }, [ownAccount, t]);
  useEffect(load, [load]);

  if (failed) return <p role="alert">{failed}</p>;
  if (!list || !api) return <p role="status">{t('states.loading')}</p>;
  const current = list.find((entry) => entry.id === editing) ?? null;
  return (
    <div className="templates-panel">
      {list.length === 0 ? <EmptyState title={t('templates.empty')} /> : null}
      <ul className="templates-panel-list">
        {list.map((template) => (
          <li key={template.id} className="templates-panel-item">
            <span className="templates-panel-name">{template.name}</span>
            <Button
              size="sm"
              aria-label={`${t('templates.edit')} ${template.name}`}
              onClick={() => {
                setEditing(template.id);
              }}
            >
              {t('templates.edit')}
            </Button>
            <ConfirmAction
              label={t('actions.delete')}
              accessibleName={`${t('actions.delete')} ${template.name}`}
              title={t('confirm.removeTemplateTitle')}
              description={t('confirm.irreversible')}
              target={template.name}
              confirmLabel={t('actions.delete')}
              cancelLabel={t('actions.cancel')}
              closeLabel={t('actions.close')}
              variant="danger"
              size="sm"
              onConfirm={() =>
                api.remove(template.id).then(load, () => {
                  setFailed(t('templates.saveFailed'));
                })
              }
            />
          </li>
        ))}
      </ul>
      <Button
        onClick={() => {
          setEditing('new');
        }}
      >
        {t('templates.add')}
      </Button>
      {editing === 'new' ? (
        <TemplateForm
          key="new"
          api={api}
          template={null}
          onSaved={load}
          onCancel={() => {
            setEditing(null);
          }}
        />
      ) : current ? (
        <TemplateForm
          key={current.id}
          api={api}
          template={current}
          onSaved={load}
          onCancel={() => {
            setEditing(null);
          }}
        />
      ) : null}
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
