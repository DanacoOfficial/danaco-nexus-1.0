import { Alert, Badge, Button, Dialog, EmptyState, Select, TextField } from '@nexus/react';
import { useState } from 'react';
import { call } from '../api/client';
import { useI18n } from '../i18n';
import { useSession } from '../session';
import { ErrorMessage, Loadable, PageTitle, Section, useAction, useLoad } from '../ui';

type Organization = {
  id: string;
  name: string;
  domain: string;
  domainVerified: boolean;
  verificationRecord: string;
  ssoProtocol: 'oidc' | 'saml' | null;
  role?: 'owner' | 'admin' | 'member';
};
type SsoForm = {
  protocol: 'oidc' | 'saml';
  issuer: string;
  clientId: string;
  clientSecret: string;
  entryPoint: string;
  idpIssuer: string;
  idpCert: string;
};

const emptySso: SsoForm = {
  protocol: 'oidc',
  issuer: '',
  clientId: '',
  clientSecret: '',
  entryPoint: '',
  idpIssuer: '',
  idpCert: '',
};

/** Only the fields of the chosen protocol are sent; the API validates them per protocol. */
export function ssoBody(form: SsoForm) {
  return form.protocol === 'oidc'
    ? {
        protocol: 'oidc' as const,
        issuer: form.issuer,
        clientId: form.clientId,
        clientSecret: form.clientSecret,
      }
    : {
        protocol: 'saml' as const,
        entryPoint: form.entryPoint,
        idpIssuer: form.idpIssuer,
        idpCert: form.idpCert,
      };
}

function OrganizationCard({ org, onChange }: { org: Organization; onChange: () => void }) {
  const { t } = useI18n();
  const { api } = useSession();
  const [sso, setSso] = useState<SsoForm>({ ...emptySso, protocol: org.ssoProtocol ?? 'oidc' });
  const [saved, setSaved] = useState(false);
  const admin = org.role !== 'member';

  const verify = useAction(async () => {
    await call(
      api.client.POST('/v1/organizations/{id}/verify-domain', { params: { path: { id: org.id } } }),
    );
    onChange();
  });
  const save = useAction(async () => {
    await call(
      api.client.PUT('/v1/organizations/{id}/sso', {
        params: { path: { id: org.id } },
        body: ssoBody(sso),
      }),
    );
    setSaved(true);
    onChange();
  });
  const field = (key: keyof SsoForm) => ({
    value: sso[key],
    onValueChange: (value: string) => setSso({ ...sso, [key]: value }),
  });

  return (
    <Section
      title={org.name}
      actions={
        <Badge tone={org.domainVerified ? 'success' : 'warning'}>
          {org.domainVerified ? t('orgs.verified') : t('orgs.pending')}
        </Badge>
      }
    >
      <p className="text-sm text-fg-muted">{org.domain}</p>
      {!org.domainVerified && admin ? (
        <div className="flex flex-col gap-3">
          <p>{t('orgs.record', { domain: org.domain })}</p>
          <code className="break-all rounded-md bg-bg-surface-sunken p-3">
            {org.verificationRecord}
          </code>
          <ErrorMessage message={verify.message} />
          <div>
            <Button variant="primary" loading={verify.pending} onClick={() => void verify.run()}>
              {t('orgs.verify')}
            </Button>
          </div>
        </div>
      ) : null}
      {org.domainVerified && admin ? (
        <form
          className="flex max-w-xl flex-col gap-4"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            setSaved(false);
            void save.run();
          }}
        >
          <h3 className="font-semibold">
            {t('orgs.sso')}{' '}
            {org.ssoProtocol ? <Badge tone="success">{org.ssoProtocol.toUpperCase()}</Badge> : null}
          </h3>
          <Select
            label={t('orgs.protocol')}
            value={sso.protocol}
            options={[
              { value: 'oidc', label: 'OpenID Connect' },
              { value: 'saml', label: 'SAML 2.0' },
            ]}
            onValueChange={(protocol) => setSso({ ...sso, protocol: protocol as 'oidc' | 'saml' })}
          />
          {sso.protocol === 'oidc' ? (
            <>
              <TextField
                label={t('orgs.issuer')}
                type="url"
                required
                {...field('issuer')}
                error={save.fieldError('/issuer')}
              />
              <TextField label={t('orgs.clientId')} required {...field('clientId')} />
              <TextField
                label={t('orgs.clientSecret')}
                type="password"
                autoComplete="off"
                required
                {...field('clientSecret')}
              />
            </>
          ) : (
            <>
              <TextField
                label={t('orgs.entryPoint')}
                type="url"
                required
                {...field('entryPoint')}
                error={save.fieldError('/entryPoint')}
              />
              <TextField label={t('orgs.idpIssuer')} required {...field('idpIssuer')} />
              <TextField
                label={t('orgs.idpCert')}
                multiline
                required
                {...field('idpCert')}
                error={save.fieldError('/idpCert')}
              />
            </>
          )}
          <ErrorMessage message={save.message} />
          {saved ? <Alert tone="success" heading={t('orgs.ssoSaved')} /> : null}
          <div>
            <Button type="submit" variant="primary" loading={save.pending}>
              {t('common.save')}
            </Button>
          </div>
        </form>
      ) : null}
    </Section>
  );
}

export function Organizations() {
  const { t } = useI18n();
  const { api } = useSession();
  const orgs = useLoad(() => call(api.client.GET('/v1/organizations')), [api]);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ name: '', domain: '' });
  const create = useAction(async () => {
    await call(api.client.POST('/v1/organizations', { body: form }));
    setCreating(false);
    setForm({ name: '', domain: '' });
    orgs.reload();
  });

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageTitle>{t('orgs.title')}</PageTitle>
        <Button variant="primary" onClick={() => setCreating(true)}>
          {t('orgs.create')}
        </Button>
      </div>
      <Loadable state={orgs.state} reload={orgs.reload}>
        {({ items }) =>
          items.length === 0 ? (
            <EmptyState heading={t('orgs.empty')} description={t('orgs.emptyBody')} />
          ) : (
            <>
              {items.map((org) => (
                <OrganizationCard key={org.id} org={org} onChange={orgs.reload} />
              ))}
            </>
          )
        }
      </Loadable>
      <Dialog
        closeLabel={t('common.close')}
        open={creating}
        heading={t('orgs.create')}
        onClose={() => setCreating(false)}
      >
        <form
          className="flex flex-col gap-4"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            void create.run();
          }}
        >
          <TextField
            label={t('orgs.name')}
            required
            value={form.name}
            onValueChange={(name) => setForm({ ...form, name })}
            error={create.fieldError('/name')}
          />
          <TextField
            label={t('orgs.domain')}
            required
            placeholder="example.com"
            value={form.domain}
            onValueChange={(domain) => setForm({ ...form, domain })}
            error={create.fieldError('/domain')}
          />
          <ErrorMessage
            message={
              create.fieldError('/domain') || create.fieldError('/name')
                ? undefined
                : create.message
            }
          />
          <Button type="submit" variant="primary" loading={create.pending}>
            {t('orgs.create')}
          </Button>
        </form>
      </Dialog>
    </>
  );
}
