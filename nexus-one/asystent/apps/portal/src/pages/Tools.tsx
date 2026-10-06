import { Button, Select, Spinner, TextField } from '@nexus/react';
import { useState, type FormEvent } from 'react';
import { answerEvents } from '../api/client';
import { useI18n } from '../i18n';
import { Markdown } from '../Markdown';
import { useApi } from '../session';
import { answerError, useAnswer } from '../stream';
import { ErrorMessage, PageTitle, Section, useProblemMessage } from '../ui';

type Task = 'summarize' | 'translate' | 'explain';

const DOCUMENT_ACCEPT =
  '.pdf,.docx,.txt,.md,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,text/markdown';

/** Media type the API expects; browsers often leave Markdown untyped. */
export function documentType(file: File): string {
  if (file.type) return file.type;
  return file.name.toLowerCase().endsWith('.md') ? 'text/markdown' : 'text/plain';
}

/** Page and document tasks (PRD AI-04); the content is processed and not stored. */
export function Tools() {
  const { t, locale } = useI18n();
  const api = useApi();
  const problem = useProblemMessage();
  const answer = useAnswer();
  const [task, setTask] = useState<Task>('summarize');
  const [language, setLanguage] = useState<string>(locale);
  const [content, setContent] = useState('');
  const [file, setFile] = useState<File>();
  const [question, setQuestion] = useState('');

  const runTask = (event: FormEvent) => {
    event.preventDefault();
    void answer.start((signal) =>
      answerEvents(
        api.client.POST('/v1/assistant/tasks/{task}', {
          params: { path: { task } },
          body: { content, ...(language.trim() ? { language: language.trim() } : {}) },
          parseAs: 'stream',
          signal,
        }),
      ),
    );
  };

  const runDocument = (event: FormEvent) => {
    event.preventDefault();
    if (!file) return;
    void answer.start((signal) =>
      answerEvents(
        api.client.POST('/v1/assistant/documents', {
          params: {
            query: {
              filename: file.name,
              language,
              ...(question.trim() ? { instruction: question.trim() } : {}),
            },
          },
          body: file as never,
          bodySerializer: (body: unknown) => body as Blob,
          headers: { 'content-type': documentType(file) },
          parseAs: 'stream',
          signal,
        }),
      ),
    );
  };

  const streaming = answer.state.status === 'streaming';
  const failure = answer.state.status === 'failed' ? problem(answerError(answer.state)) : undefined;

  return (
    <>
      <PageTitle>{t('tools.title')}</PageTitle>
      <p className="text-fg-muted">{t('tools.intro')}</p>
      <Section title={t('tools.pasted')}>
        <form className="flex flex-col gap-3" onSubmit={runTask}>
          <Select
            label={t('tools.task')}
            value={task}
            options={[
              { value: 'summarize', label: t('tools.summarize') },
              { value: 'translate', label: t('tools.translate') },
              { value: 'explain', label: t('tools.explain') },
            ]}
            onValueChange={(value) => setTask(value as Task)}
          />
          <TextField
            label={t('tools.language')}
            value={language}
            onValueChange={setLanguage}
            required={task === 'translate'}
          />
          <TextField
            label={t('tools.content')}
            multiline
            value={content}
            onValueChange={setContent}
          />
          <Button type="submit" variant="primary" disabled={!content.trim() || streaming}>
            {t('tools.run')}
          </Button>
        </form>
      </Section>
      <Section title={t('tools.analyse')}>
        <form className="flex flex-col gap-3" onSubmit={runDocument}>
          <label className="nx-field">
            <span className="nx-field__label">{t('tools.document')}</span>
            <input
              className="nx-field__control"
              type="file"
              accept={DOCUMENT_ACCEPT}
              onChange={(event) => setFile(event.currentTarget.files?.[0])}
            />
          </label>
          <TextField label={t('tools.question')} value={question} onValueChange={setQuestion} />
          <Button type="submit" variant="primary" disabled={!file || streaming}>
            {t('tools.analyse')}
          </Button>
        </form>
      </Section>
      {answer.state.status !== 'idle' ? (
        <Section
          title={t('tools.result')}
          actions={
            streaming ? (
              <Button variant="secondary" size="sm" onClick={answer.stop}>
                {t('chat.stop')}
              </Button>
            ) : null
          }
        >
          {streaming && !answer.state.text ? <Spinner label={t('chat.generating')} /> : null}
          {answer.state.text ? <Markdown text={answer.state.text} /> : null}
          {answer.state.status === 'stopped' ? (
            <p className="text-sm text-fg-muted">{t('chat.stopped')}</p>
          ) : null}
          <ErrorMessage message={failure} />
        </Section>
      ) : null}
    </>
  );
}
