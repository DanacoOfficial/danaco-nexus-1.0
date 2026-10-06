import { Alert, Button, EmptyState, Select, TextField } from '@nexus/react';
import { useState } from 'react';
import { call } from '../api/client';
import { useI18n } from '../i18n';
import { useSession } from '../session';
import { ErrorMessage, Loadable, Section, useAction, useLoad } from '../ui';

type Filter = { mode: 'blocklist' | 'allowlist'; allowedHosts: string[]; blockedHosts: string[] };
type Child = { accountId: string; email: string; displayName: string; filter: Filter };

/** Hosts typed one per line (or separated by spaces/commas), blanks dropped. */
export function parseHosts(text: string): string[] {
  return text
    .split(/[\s,]+/)
    .map((host) => host.trim())
    .filter(Boolean);
}

function ChildCard({ child, onChange }: { child: Child; onChange: () => void }) {
  const { t } = useI18n();
  const { api } = useSession();
  const [mode, setMode] = useState(child.filter.mode);
  const [hosts, setHosts] = useState(
    (child.filter.mode === 'allowlist'
      ? child.filter.allowedHosts
      : child.filter.blockedHosts
    ).join('\n'),
  );
  const [saved, setSaved] = useState(false);
  const path = { params: { path: { childId: child.accountId } } };
  const save = useAction(async () => {
    const list = parseHosts(hosts);
    const body = {
      mode,
      allowedHosts: mode === 'allowlist' ? list : [],
      blockedHosts: mode === 'blocklist' ? list : [],
    };
    const stored = await call(
      api.client.PUT('/v1/me/family/children/{childId}/filter', { ...path, body }),
    );
    setHosts((stored.mode === 'allowlist' ? stored.allowedHosts : stored.blockedHosts).join('\n'));
    setSaved(true);
  });
  const remove = useAction(async () => {
    await call(api.client.DELETE('/v1/me/family/children/{childId}', path));
    onChange();
  });

  return (
    <form
      className="flex flex-col gap-3 rounded-md border border-border-default p-4"
      noValidate
      aria-label={child.displayName}
      onSubmit={(event) => {
        event.preventDefault();
        setSaved(false);
        void save.run();
      }}
    >
      <h3 className="font-semibold">
        {child.displayName} <span className="text-sm text-fg-muted">{child.email}</span>
      </h3>
      <Select
        label={t('family.mode')}
        value={mode}
        options={[
          { value: 'blocklist', label: t('family.blocklist') },
          { value: 'allowlist', label: t('family.allowlist') },
        ]}
        onValueChange={(value) => setMode(value as Filter['mode'])}
      />
      <TextField
        label={t('family.hosts')}
        multiline
        value={hosts}
        onValueChange={setHosts}
        error={save.fieldError('/allowedHosts') ?? save.fieldError('/blockedHosts')}
      />
      <ErrorMessage message={save.message ?? remove.message} />
      {saved ? <Alert tone="success" heading={t('family.saved')} /> : null}
      <div className="flex gap-2">
        <Button type="submit" variant="primary" loading={save.pending}>
          {t('family.save')}
        </Button>
        <Button variant="danger" loading={remove.pending} onClick={() => void remove.run()}>
          {t('family.remove')}
        </Button>
      </div>
    </form>
  );
}

/** Parent panel (ADR-0033): invitations, linked children and their content filters. */
export function FamilySection() {
  const { t } = useI18n();
  const { api } = useSession();
  const children = useLoad(() => call(api.client.GET('/v1/me/family/children')), [api]);
  const parents = useLoad(() => call(api.client.GET('/v1/me/family/parents')), [api]);
  const [code, setCode] = useState<string>();
  const [joinCode, setJoinCode] = useState('');
  const [joined, setJoined] = useState(false);
  const invite = useAction(async () => {
    setCode((await call(api.client.POST('/v1/me/family/invites'))).code);
  });
  const accept = useAction(async () => {
    await call(api.client.POST('/v1/me/family/accept', { body: { code: joinCode } }));
    setJoined(true);
    parents.reload();
  });

  return (
    <Section
      title={t('family.title')}
      actions={
        <Button size="sm" loading={invite.pending} onClick={() => void invite.run()}>
          {t('family.invite')}
        </Button>
      }
    >
      <p>{t('family.body')}</p>
      <ErrorMessage message={invite.message} />
      {code ? <Alert tone="info" heading={t('family.code', { code })} /> : null}
      <Loadable state={parents.state} reload={parents.reload}>
        {({ items }) =>
          items.length ? (
            <p>{t('family.parents', { names: items.map((p) => p.displayName).join(', ') })}</p>
          ) : null
        }
      </Loadable>
      <h3 className="font-semibold">{t('family.children')}</h3>
      <Loadable state={children.state} reload={children.reload}>
        {({ items }) =>
          items.length === 0 ? (
            <EmptyState heading={t('family.noChildren')} />
          ) : (
            <div className="flex flex-col gap-4">
              {items.map((child) => (
                <ChildCard key={child.accountId} child={child} onChange={children.reload} />
              ))}
            </div>
          )
        }
      </Loadable>
      <form
        className="flex max-w-md flex-col gap-3"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void accept.run();
        }}
      >
        <h3 className="font-semibold">{t('family.accept')}</h3>
        <TextField
          label={t('family.acceptCode')}
          autoComplete="off"
          value={joinCode}
          onValueChange={setJoinCode}
        />
        <ErrorMessage message={accept.message} />
        {joined ? <Alert tone="success" heading={t('family.accepted')} /> : null}
        <div>
          <Button type="submit" loading={accept.pending}>
            {t('family.accept')}
          </Button>
        </div>
      </form>
    </Section>
  );
}
