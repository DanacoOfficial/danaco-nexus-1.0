import { useCallback, useEffect, useRef, useState } from 'react';
import { Button, EmptyState, Input } from '@nexus-mail/design-system/web';
import { describeError } from '@nexus-mail/client-core';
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
      <p>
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
      {problem ? <p role="alert">{problem}</p> : null}
      <Button type="submit" variant="primary">
        {t('actions.save')}
      </Button>
      <Button onClick={props.onCancel}>{t('actions.cancel')}</Button>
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
    <div>
      {list.length === 0 ? <EmptyState title={t('templates.empty')} /> : null}
      <ul>
        {list.map((template) => (
          <li key={template.id}>
            <span>{template.name}</span>{' '}
            <Button
              size="sm"
              aria-label={`${t('templates.edit')} ${template.name}`}
              onClick={() => {
                setEditing(template.id);
              }}
            >
              {t('templates.edit')}
            </Button>{' '}
            <Button
              size="sm"
              variant="danger"
              aria-label={`${t('actions.delete')} ${template.name}`}
              onClick={() => {
                void api.remove(template.id).then(load, () => {
                  setFailed(t('templates.saveFailed'));
                });
              }}
            >
              {t('actions.delete')}
            </Button>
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
