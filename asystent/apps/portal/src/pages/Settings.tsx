import { Badge, Button, Select, TextField } from '@nexus/react';
import { useState, type FormEvent } from 'react';
import { call } from '../api/client';
import { useI18n } from '../i18n';
import { useApi } from '../session';
import { ErrorMessage, Loadable, PageTitle, Section, useAction, useLoad } from '../ui';

type KeyedProvider = 'openai' | 'anthropic' | 'gemini' | 'openrouter';

const PROVIDER_NAMES: Record<string, string> = {
  openai: 'OpenAI',
  anthropic: 'Anthropic',
  gemini: 'Google Gemini',
  openrouter: 'OpenRouter',
  ollama: 'Ollama',
};

/** Usage of the month, available models and the user's own provider keys (PRD AI-02). */
export function Settings() {
  const { t, number, date } = useI18n();
  const api = useApi();
  const usage = useLoad(() => call(api.client.GET('/v1/assistant/usage')), [api]);
  const models = useLoad(() => call(api.client.GET('/v1/assistant/models')), [api]);
  const keys = useLoad(() => call(api.client.GET('/v1/assistant/provider-keys')), [api]);
  const [form, setForm] = useState<{ provider: KeyedProvider; secret: string; label: string }>({
    provider: 'openai',
    secret: '',
    label: '',
  });

  const add = useAction(async () => {
    await call(
      api.client.POST('/v1/assistant/provider-keys', {
        body: {
          provider: form.provider,
          secret: form.secret.trim(),
          ...(form.label.trim() ? { label: form.label.trim() } : {}),
        },
      }),
    );
    setForm({ ...form, secret: '', label: '' });
    keys.reload();
    models.reload();
  });
  const remove = useAction(async (id: string) => {
    await call(api.client.DELETE('/v1/assistant/provider-keys/{id}', { params: { path: { id } } }));
    keys.reload();
    models.reload();
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void add.run();
  };

  const unavailable = models.state.status === 'ready' ? models.state.data.unavailableKeys : [];

  return (
    <>
      <PageTitle>{t('settings.title')}</PageTitle>
      <Section title={t('settings.usage')}>
        <Loadable state={usage.state} reload={usage.reload}>
          {(data) => (
            <ul className="flex flex-col gap-1">
              <li>
                {t('settings.tokens', {
                  used: number(data.tokens),
                  limit: number(data.monthlyTokenLimit),
                })}
              </li>
              <li>{t('settings.ownTokens', { tokens: number(data.ownKeyTokens) })}</li>
            </ul>
          )}
        </Loadable>
      </Section>
      <Section title={t('settings.models')}>
        <Loadable state={models.state} reload={models.reload}>
          {(data) => (
            <ul className="flex flex-col gap-2">
              {data.items.map((model) => (
                <li key={model.id} className="flex flex-wrap items-center gap-2">
                  <span>{model.label}</span>
                  <Badge tone={model.source === 'nexus' ? 'accent' : 'neutral'}>
                    {model.source === 'nexus' ? t('settings.nexusModel') : t('settings.ownKey')}
                  </Badge>
                  <span className="text-sm text-fg-muted">{PROVIDER_NAMES[model.provider]}</span>
                </li>
              ))}
            </ul>
          )}
        </Loadable>
      </Section>
      <Section title={t('settings.keys')}>
        <p className="text-fg-muted">{t('settings.keysIntro')}</p>
        <Loadable state={keys.state} reload={keys.reload}>
          {(data) =>
            data.items.length ? (
              <ul className="flex flex-col gap-2">
                {data.items.map((key) => (
                  <li key={key.id} className="flex flex-wrap items-center justify-between gap-2">
                    <span className="flex flex-col">
                      <span className="font-medium">{key.label}</span>
                      <span className="text-sm text-fg-muted">
                        {PROVIDER_NAMES[key.provider]} ·{' '}
                        {t('settings.keyEnding', { last: key.lastFour })} · {date(key.createdAt)}
                      </span>
                      {unavailable.includes(key.id) ? (
                        <span className="text-sm text-fg-danger">
                          {t('settings.keyUnavailable')}
                        </span>
                      ) : null}
                    </span>
                    <Button variant="ghost" size="sm" onClick={() => void remove.run(key.id)}>
                      {t('common.delete')}
                    </Button>
                  </li>
                ))}
              </ul>
            ) : (
              <p>{t('settings.noKeys')}</p>
            )
          }
        </Loadable>
        <ErrorMessage message={remove.message} />
        <form className="flex flex-col gap-3" onSubmit={submit} noValidate>
          <Select
            label={t('settings.provider')}
            value={form.provider}
            options={(['openai', 'anthropic', 'gemini', 'openrouter'] as const).map((value) => ({
              value,
              label: PROVIDER_NAMES[value]!,
            }))}
            onValueChange={(provider) => setForm({ ...form, provider: provider as KeyedProvider })}
          />
          <TextField
            label={t('settings.secret')}
            type="password"
            autoComplete="off"
            value={form.secret}
            onValueChange={(secret) => setForm({ ...form, secret })}
            error={add.fieldError('/secret')}
            required
          />
          <TextField
            label={t('settings.label')}
            value={form.label}
            onValueChange={(label) => setForm({ ...form, label })}
          />
          <ErrorMessage message={add.fieldError('/secret') ? undefined : add.message} />
          <Button
            type="submit"
            variant="primary"
            loading={add.pending}
            disabled={!form.secret.trim()}
          >
            {t('settings.addKey')}
          </Button>
        </form>
      </Section>
    </>
  );
}
