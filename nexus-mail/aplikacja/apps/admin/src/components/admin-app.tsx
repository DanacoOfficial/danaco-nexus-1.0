'use client';

import { type ReactNode, useCallback, useEffect, useMemo, useState } from 'react';
import {
  type AdminApi,
  AdminClient,
  AdminError,
  type AuditRecord,
  type Domain,
  type Group,
  type Mailbox,
  type Organization,
  type Overview,
  type QuarantineListing,
  type Role,
  type RoleAssignment,
  type ServiceState,
  type SharedMailbox,
  type SharedRights,
  type TraceEvent,
  type UserProfile,
} from '../client/admin-client';
import { type Locale, type MessageKey, messages } from '../i18n/messages';

type Tab =
  'overview' | 'domains' | 'users' | 'shared' | 'admins' | 'audit' | 'trace' | 'quarantine' | 'policy';

const TABS: readonly Tab[] = [
  'overview',
  'domains',
  'users',
  'shared',
  'admins',
  'audit',
  'trace',
  'quarantine',
  'policy',
];

const ROLE_LABELS: Record<Role, MessageKey> = {
  owner: 'roleOwner',
  admin: 'roleAdmin',
  helpdesk: 'roleHelpdesk',
  auditor: 'roleAuditor',
};

export interface AdminAppProps {
  email: string;
  locale: Locale;
  client?: AdminApi;
}

/**
 * The administration portal. It shows every tab to every role on purpose: what a role may do is decided
 * by `admin-api` (ADR-0025) and a refused operation is explained, never hidden as if it did not exist.
 */
export function AdminApp({ email, locale, client: given }: AdminAppProps) {
  const t = messages(locale);
  const client = useMemo(() => given ?? new AdminClient(), [given]);
  const [roles, setRoles] = useState<RoleAssignment[] | null>(null);
  const [organization, setOrganization] = useState<string | null>(null);
  const [known, setKnown] = useState<Organization[]>([]);
  const [newOrganization, setNewOrganization] = useState('');
  const [tab, setTab] = useState<Tab>('overview');
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    client.me().then(
      (assigned) => {
        setRoles(assigned);
        setOrganization(assigned.find((entry) => entry.organizationId)?.organizationId ?? null);
        if (assigned.length > 0) client.organizations().then(setKnown, () => undefined);
      },
      () => {
        setRoles([]);
      },
    );
  }, [client]);

  const report = useCallback(
    (error: unknown) => {
      setNotice(error instanceof AdminError && error.forbidden ? t.forbidden : t.error);
    },
    [t],
  );

  if (roles === null) return <p className="p-8">{t.loading}</p>;
  if (roles.length === 0)
    return (
      <main className="p-8">
        <p role="alert">{t.noAccess}</p>
      </main>
    );

  const platformOwner = roles.some((entry) => entry.organizationId === null && entry.role === 'owner');
  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-4 p-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold">{t.title}</h1>
        <span className="text-muted">{email}</span>
      </header>
      <label className="flex items-center gap-2">
        {t.organization}
        <input
          aria-label={t.organization}
          list="nm-organizations"
          className="w-96 rounded-lg border border-line bg-canvas px-3 py-2"
          value={organization ?? ''}
          onChange={(event) => {
            setOrganization(event.target.value.trim() || null);
          }}
        />
        <datalist id="nm-organizations">
          {known.map((entry) => (
            <option key={entry.id} value={entry.id} label={entry.name} />
          ))}
        </datalist>
      </label>
      {platformOwner ? (
        <form
          className="flex items-center gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            client.createOrganization(newOrganization.trim()).then((created) => {
              setKnown((current) => [...current, created]);
              setOrganization(created.id);
              setNewOrganization('');
              setNotice(t.saved);
            }, report);
          }}
        >
          <input
            aria-label={t.organizationName}
            className="w-72 rounded-lg border border-line bg-canvas px-3 py-2"
            value={newOrganization}
            onChange={(event) => {
              setNewOrganization(event.target.value);
            }}
          />
          <button
            type="submit"
            className="rounded-lg border border-line px-3 py-2"
            disabled={!newOrganization.trim()}
          >
            {t.createOrganization}
          </button>
        </form>
      ) : null}
      <nav className="flex gap-2" role="tablist">
        {TABS.map((name) => (
          <button
            key={name}
            role="tab"
            type="button"
            aria-selected={tab === name}
            className="rounded-lg px-3 py-1.5 aria-selected:bg-selected"
            onClick={() => {
              setTab(name);
              setNotice(null);
            }}
          >
            {t[name]}
          </button>
        ))}
      </nav>
      {notice ? <p role="alert">{notice}</p> : null}
      {organization ? (
        <section role="tabpanel">
          {tab === 'overview' ? (
            <OverviewPanel client={client} organization={organization} t={t} onError={report} />
          ) : null}
          {tab === 'domains' ? (
            <Domains client={client} organization={organization} t={t} onError={report} />
          ) : null}
          {tab === 'users' ? (
            <Users client={client} organization={organization} t={t} onError={report} />
          ) : null}
          {tab === 'shared' ? (
            <SharedMailboxes
              client={client}
              organization={organization}
              t={t}
              onError={report}
              onSaved={() => {
                setNotice(t.saved);
              }}
            />
          ) : null}
          {tab === 'admins' ? (
            <Admins
              client={client}
              organization={organization}
              t={t}
              onError={report}
              onSaved={() => {
                setNotice(t.saved);
              }}
            />
          ) : null}
          {tab === 'audit' ? (
            <Audit client={client} organization={organization} t={t} onError={report} />
          ) : null}
          {tab === 'trace' ? (
            <Trace client={client} organization={organization} t={t} onError={report} />
          ) : null}
          {tab === 'quarantine' ? (
            <Quarantine
              client={client}
              organization={organization}
              t={t}
              onError={report}
              onSaved={() => {
                setNotice(t.saved);
              }}
            />
          ) : null}
          {tab === 'policy' ? (
            <Policy
              client={client}
              organization={organization}
              t={t}
              onError={report}
              onSaved={() => {
                setNotice(t.saved);
              }}
            />
          ) : null}
        </section>
      ) : null}
    </main>
  );
}

interface PanelProps {
  client: AdminApi;
  organization: string;
  t: Record<MessageKey, string>;
  onError: (error: unknown) => void;
}

const input = 'rounded-lg border border-line bg-canvas px-3 py-2';
const button = 'rounded-lg border border-line px-3 py-1.5 hover:bg-hover';

const RIGHTS_LABELS: Record<SharedRights, MessageKey> = {
  read: 'sharedRead',
  'read-send': 'sharedReadSend',
};

/**
 * Shared mailboxes of the organization (ADR-0030): created in a verified domain of the organization,
 * used by its users with read, or read and send, access. Deleting one keeps its address reserved.
 */
function SharedMailboxes({
  client,
  organization,
  t,
  onError,
  onSaved,
}: PanelProps & { onSaved: () => void }) {
  const [mailboxes, setMailboxes] = useState<SharedMailbox[] | null>(null);
  const [localPart, setLocalPart] = useState('');
  const [domain, setDomain] = useState('');
  const [members, setMembers] = useState<Record<string, { address: string; rights: SharedRights }>>({});
  const load = useCallback(() => {
    client.sharedMailboxes(organization).then(setMailboxes, onError);
  }, [client, organization, onError]);
  useEffect(load, [load]);
  if (!mailboxes) return null;
  const act = (action: Promise<unknown>, after?: () => void) => {
    action.then(() => {
      after?.();
      onSaved();
      load();
    }, onError);
  };
  const member = (id: string) => members[id] ?? { address: '', rights: 'read' as SharedRights };
  return (
    <div className="flex flex-col gap-4">
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          act(
            client.createSharedMailbox(organization, {
              localPart: localPart.trim().toLowerCase(),
              domain: domain.trim().toLowerCase(),
            }),
            () => {
              setLocalPart('');
            },
          );
        }}
      >
        <label className="flex flex-col gap-1">
          {t.sharedLocalPart}
          <input
            className={input}
            value={localPart}
            required
            onChange={(event) => {
              setLocalPart(event.target.value);
            }}
          />
        </label>
        <label className="flex flex-col gap-1">
          {t.sharedDomain}
          <input
            className={input}
            value={domain}
            required
            onChange={(event) => {
              setDomain(event.target.value);
            }}
          />
        </label>
        <button type="submit" className={button}>
          {t.sharedCreate}
        </button>
      </form>
      {mailboxes.length === 0 ? <p>{t.empty}</p> : null}
      {mailboxes.map((mailbox) => (
        <section
          key={mailbox.id}
          aria-label={mailbox.address}
          className="flex flex-col gap-2 rounded-lg border border-line p-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-semibold">{mailbox.address}</h2>
            <button
              type="button"
              className={button}
              onClick={() => {
                act(client.deleteSharedMailbox(organization, mailbox.id));
              }}
            >
              {t.sharedDelete}
            </button>
          </div>
          {mailbox.members.length === 0 ? <p className="text-muted">{t.sharedNoMembers}</p> : null}
          <ul className="flex flex-col gap-1">
            {mailbox.members.map((entry) => (
              <li key={entry.mailboxId} className="flex items-center gap-3">
                <span>{entry.address}</span>
                <span className="text-muted">{t[RIGHTS_LABELS[entry.rights]]}</span>
                <button
                  type="button"
                  className={button}
                  aria-label={`${t.sharedRevoke} ${entry.address}`}
                  onClick={() => {
                    act(client.revokeSharedMailbox(organization, mailbox.id, entry.mailboxId));
                  }}
                >
                  {t.sharedRevoke}
                </button>
              </li>
            ))}
          </ul>
          <form
            className="flex flex-wrap items-end gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              const draft = member(mailbox.id);
              act(
                client.grantSharedMailbox(
                  organization,
                  mailbox.id,
                  draft.address.trim().toLowerCase(),
                  draft.rights,
                ),
                () => {
                  setMembers((current) => ({ ...current, [mailbox.id]: { ...draft, address: '' } }));
                },
              );
            }}
          >
            <label className="flex flex-col gap-1">
              {t.sharedMember}
              <input
                className={input}
                type="email"
                required
                value={member(mailbox.id).address}
                onChange={(event) => {
                  const address = event.target.value;
                  setMembers((current) => ({ ...current, [mailbox.id]: { ...member(mailbox.id), address } }));
                }}
              />
            </label>
            <label className="flex flex-col gap-1">
              {t.sharedRights}
              <select
                className={input}
                value={member(mailbox.id).rights}
                onChange={(event) => {
                  const rights = event.target.value as SharedRights;
                  setMembers((current) => ({ ...current, [mailbox.id]: { ...member(mailbox.id), rights } }));
                }}
              >
                <option value="read">{t.sharedRead}</option>
                <option value="read-send">{t.sharedReadSend}</option>
              </select>
            </label>
            <button type="submit" className={button}>
              {t.sharedGrant}
            </button>
          </form>
        </section>
      ))}
    </div>
  );
}

function Tile({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-col gap-1 rounded-lg border border-line p-4">
      <h2 className="text-sm text-muted">{title}</h2>
      {children}
    </section>
  );
}

/** Summary of the organization; a tile whose service does not answer says so instead of a number. */
function OverviewPanel({ client, organization, t, onError }: PanelProps) {
  const [overview, setOverview] = useState<Overview | null>(null);
  useEffect(() => {
    client.overview(organization).then(setOverview, onError);
  }, [client, organization, onError]);
  if (!overview) return null;
  const { domains, users, retention, deniedLast24h, services } = overview;
  const state = (value: ServiceState) => (value === 'up' ? t.serviceUp : t.serviceDown);
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <Tile title={t.domains}>
        {domains ? (
          <p>
            <strong className="text-2xl">{domains.total}</strong> ({domains.verified} {t.overviewVerified})
          </p>
        ) : (
          <p>{t.unavailable}</p>
        )}
      </Tile>
      <Tile title={t.users}>
        {users ? (
          <p>
            <strong className="text-2xl">{users.total}</strong> ({users.disabled} {t.overviewDisabled})
          </p>
        ) : (
          <p>{t.unavailable}</p>
        )}
      </Tile>
      <Tile title={t.policy}>
        <p>
          {retention
            ? retention.retentionDays === null
              ? t.overviewNoRetention
              : t.overviewRetention.replace('{n}', String(retention.retentionDays))
            : t.unavailable}
        </p>
      </Tile>
      <Tile title={t.overviewDenied}>
        <p>
          <strong className="text-2xl">{deniedLast24h}</strong>
        </p>
      </Tile>
      <Tile title={t.services}>
        <p>
          {t.serviceControlPlane}: {state(services.controlPlane)}
        </p>
        <p>
          {t.serviceHome}: {state(services.home)}
        </p>
      </Tile>
    </div>
  );
}

function Domains({ client, organization, t, onError }: PanelProps) {
  const [domains, setDomains] = useState<Domain[]>([]);
  const [name, setName] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const load = useCallback(() => {
    client.domains(organization).then(setDomains, onError);
  }, [client, organization, onError]);
  useEffect(load, [load]);
  return (
    <div className="flex flex-col gap-3">
      <ul>
        {domains.length === 0 ? <li>{t.empty}</li> : null}
        {domains.map((domain) => (
          <li key={domain.name} className="flex items-center gap-3">
            <span>
              {domain.name} — {domain.verified ? t.verified : t.unverified}
            </span>
            {/* Groups need a verified domain: the mail server serves only domains with their DNS in place. */}
            {domain.verified ? (
              <button
                type="button"
                className={button}
                aria-label={`${t.groups} ${domain.name}`}
                onClick={() => {
                  setOpen(domain.name);
                }}
              >
                {t.groups}
              </button>
            ) : null}
          </li>
        ))}
      </ul>
      {open ? (
        <Groups client={client} organization={organization} domain={open} t={t} onError={onError} />
      ) : null}
      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          client.addDomain(organization, name.trim()).then(() => {
            setName('');
            load();
          }, onError);
        }}
      >
        <input
          aria-label={t.domainName}
          className={input}
          value={name}
          onChange={(event) => {
            setName(event.target.value);
          }}
        />
        <button type="submit" className={button}>
          {t.addDomain}
        </button>
      </form>
    </div>
  );
}

function Users({ client, organization, t, onError }: PanelProps) {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const search = useCallback(() => {
    client.users(organization, query).then(setUsers, onError);
  }, [client, organization, query, onError]);
  return (
    <div className="flex flex-col gap-3">
      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          search();
        }}
      >
        <input
          aria-label={t.searchUsers}
          className={input}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
          }}
        />
        <button type="submit" className={button}>
          {t.search}
        </button>
      </form>
      <ul>
        {users.map((user) => (
          <li key={user.id} className="flex items-center gap-3">
            {user.displayName ?? user.id} {user.email ? <>&lt;{user.email}&gt;</> : null}
            {user.status === 'disabled' ? <span>{t.disabled}</span> : null}
            {user.status === 'deleted' ? <span>{t.deleted}</span> : null}
            <span className="text-muted">{user.mailboxes.map((mailbox) => mailbox.address).join(', ')}</span>
            <button
              type="button"
              className={button}
              aria-label={`${t.mailboxes} ${user.email ?? user.id}`}
              onClick={() => {
                setOpen(user.id);
              }}
            >
              {t.mailboxes}
            </button>
          </li>
        ))}
      </ul>
      {open ? (
        <Mailboxes client={client} organization={organization} userId={open} t={t} onError={onError} />
      ) : null}
    </div>
  );
}

const GB = 1024 ** 3;

/** Mailboxes of one user: usage, quota in GB and sending on or off (e.g. after an account takeover). */
function Mailboxes({ client, organization, userId, t, onError }: PanelProps & { userId: string }) {
  const [mailboxes, setMailboxes] = useState<Mailbox[]>([]);
  const [quotas, setQuotas] = useState<Record<string, string>>({});
  const [aliases, setAliases] = useState<Record<string, string>>({});
  const load = useCallback(() => {
    client.mailboxes(organization, userId).then(setMailboxes, onError);
  }, [client, organization, userId, onError]);
  useEffect(load, [load]);
  if (mailboxes.length === 0) return <p>{t.empty}</p>;
  return (
    <ul className="flex flex-col gap-2">
      {mailboxes.map((mailbox) => (
        <li key={mailbox.id} className="flex flex-wrap items-center gap-3">
          <span>
            {mailbox.address} — {(mailbox.usedBytes / GB).toFixed(2)} / {(mailbox.quotaBytes / GB).toFixed(1)}{' '}
            GB
          </span>
          <form
            className="flex items-center gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              const gigabytes = Number(quotas[mailbox.id]);
              if (Number.isFinite(gigabytes) && gigabytes > 0)
                client.setQuota(mailbox.id, Math.round(gigabytes * GB)).then(load, onError);
            }}
          >
            <input
              aria-label={`${t.quota} ${mailbox.address}`}
              inputMode="decimal"
              className="w-24 rounded-lg border border-line bg-canvas px-2 py-1"
              value={quotas[mailbox.id] ?? ''}
              onChange={(event) => {
                setQuotas({ ...quotas, [mailbox.id]: event.target.value });
              }}
            />
            <button type="submit" className="rounded-lg px-3 py-1 text-accent">
              {t.setQuota}
            </button>
          </form>
          <button
            type="button"
            className="rounded-lg px-3 py-1 text-danger"
            onClick={() => {
              client.setSuspended(mailbox.id, !mailbox.suspended).then(load, onError);
            }}
          >
            {mailbox.suspended ? t.resumeSending : t.suspendSending}
          </button>
          <button
            type="button"
            className="rounded-lg px-3 py-1 text-accent"
            onClick={() => {
              client.setLegalHold(mailbox.id, !mailbox.legalHold).then(load, onError);
            }}
          >
            {mailbox.legalHold ? t.releaseHold : t.legalHold}
          </button>
          <form
            className="flex items-center gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              client
                .setAliases(mailbox.id, lines(aliases[mailbox.id] ?? mailbox.aliases.join(', ')))
                .then(load, onError);
            }}
          >
            <input
              aria-label={`${t.aliases} ${mailbox.address}`}
              className="w-72 rounded-lg border border-line bg-canvas px-2 py-1"
              value={aliases[mailbox.id] ?? mailbox.aliases.join(', ')}
              onChange={(event) => {
                setAliases({ ...aliases, [mailbox.id]: event.target.value });
              }}
            />
            <button type="submit" className="rounded-lg px-3 py-1 text-accent">
              {t.saveAliases}
            </button>
          </form>
        </li>
      ))}
    </ul>
  );
}

const lines = (text: string) =>
  text
    .split(/[\s,;]+/)
    .map((entry) => entry.trim())
    .filter(Boolean);

/** Groups (distribution lists) of one domain: create with members, change members, delete. */
function Groups({ client, organization, domain, t, onError }: PanelProps & { domain: string }) {
  const [groups, setGroups] = useState<Group[]>([]);
  const [localPart, setLocalPart] = useState('');
  const [members, setMembers] = useState('');
  const [edits, setEdits] = useState<Record<string, string>>({});
  const load = useCallback(() => {
    client.groups(organization, domain).then(setGroups, onError);
  }, [client, organization, domain, onError]);
  useEffect(load, [load]);
  return (
    <section aria-label={`${t.groups} ${domain}`} className="flex flex-col gap-2">
      <ul className="flex flex-col gap-2">
        {groups.map((group) => (
          <li key={group.id} className="flex flex-wrap items-center gap-2">
            <span className="font-semibold">{group.address}</span>
            <input
              aria-label={`${t.members} ${group.address}`}
              className={input}
              value={edits[group.id] ?? group.recipients.join(', ')}
              onChange={(event) => {
                setEdits({ ...edits, [group.id]: event.target.value });
              }}
            />
            <button
              type="button"
              className={button}
              onClick={() => {
                client
                  .setGroupMembers(
                    organization,
                    domain,
                    group.id,
                    lines(edits[group.id] ?? group.recipients.join(', ')),
                  )
                  .then(load, onError);
              }}
            >
              {t.saveMembers}
            </button>
            <button
              type="button"
              className={button}
              aria-label={`${t.deleteGroup} ${group.address}`}
              onClick={() => {
                client.deleteGroup(organization, domain, group.id).then(load, onError);
              }}
            >
              {t.deleteGroup}
            </button>
          </li>
        ))}
      </ul>
      <form
        className="flex flex-wrap gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (!localPart.trim()) return;
          client
            .createGroup(organization, domain, localPart.trim().toLowerCase(), lines(members))
            .then(() => {
              setLocalPart('');
              setMembers('');
              load();
            }, onError);
        }}
      >
        <input
          aria-label={t.groupName}
          className={input}
          value={localPart}
          onChange={(event) => {
            setLocalPart(event.target.value);
          }}
        />
        <span className="self-center">@{domain}</span>
        <input
          aria-label={t.members}
          className={input}
          value={members}
          onChange={(event) => {
            setMembers(event.target.value);
          }}
        />
        <button type="submit" className={button}>
          {t.createGroup}
        </button>
      </form>
    </section>
  );
}

function Admins({ client, organization, t, onError, onSaved }: PanelProps & { onSaved: () => void }) {
  const [admins, setAdmins] = useState<RoleAssignment[]>([]);
  const [subject, setSubject] = useState('');
  const [role, setRole] = useState<Role>('auditor');
  const load = useCallback(() => {
    client.admins(organization).then(setAdmins, onError);
  }, [client, organization, onError]);
  useEffect(load, [load]);
  return (
    <div className="flex flex-col gap-3">
      <ul>
        {admins.map((entry) => (
          <li key={entry.subject} className="flex items-center gap-3">
            {entry.subject} — {t[ROLE_LABELS[entry.role]]}
            <button
              type="button"
              className={button}
              aria-label={`${t.revoke} ${entry.subject}`}
              onClick={() => {
                client.revoke(organization, entry.subject).then(() => {
                  onSaved();
                  load();
                }, onError);
              }}
            >
              {t.revoke}
            </button>
          </li>
        ))}
      </ul>
      <form
        className="flex flex-wrap gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          client.grant(organization, subject.trim(), role).then(() => {
            setSubject('');
            onSaved();
            load();
          }, onError);
        }}
      >
        <input
          aria-label={t.subject}
          className={input}
          value={subject}
          onChange={(event) => {
            setSubject(event.target.value);
          }}
        />
        <select
          aria-label={t.role}
          className={input}
          value={role}
          onChange={(event) => {
            setRole(event.target.value as Role);
          }}
        >
          {(Object.keys(ROLE_LABELS) as Role[]).map((name) => (
            <option key={name} value={name}>
              {t[ROLE_LABELS[name]]}
            </option>
          ))}
        </select>
        <button type="submit" className={button}>
          {t.grant}
        </button>
      </form>
    </div>
  );
}

/** Sign-in rules of the organization; Nexus Accounts applies them at the next sign-in. */
/** Mail retention of the organization; sign-in rules of accounts are set in Nexus Home. */
function Policy({ client, organization, t, onError, onSaved }: PanelProps & { onSaved: () => void }) {
  const [retention, setRetention] = useState<string | null>(null);
  useEffect(() => {
    client.retention(organization).then((loaded) => {
      setRetention(loaded.retentionDays === null ? '' : String(loaded.retentionDays));
    }, onError);
  }, [client, organization, onError]);
  if (retention === null) return null;
  return (
    <div className="flex flex-col gap-8">
      <form
        className="flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          const days = retention.trim() === '' ? null : Number(retention);
          client.setRetention(organization, days).then((saved) => {
            setRetention(saved.retentionDays === null ? '' : String(saved.retentionDays));
            onSaved();
          }, onError);
        }}
      >
        <label className="flex items-center gap-2">
          {t.retentionDays}
          <input
            type="number"
            min={1}
            max={3650}
            className="w-24 rounded-lg border border-line bg-canvas px-3 py-2"
            value={retention}
            onChange={(event) => {
              setRetention(event.target.value);
            }}
          />
        </label>
        <button type="submit" className="self-start rounded-lg bg-accent px-3 py-2 text-on-accent">
          {t.saveRetention}
        </button>
      </form>
      <AssistantPolicyForm
        client={client}
        organization={organization}
        t={t}
        onError={onError}
        onSaved={onSaved}
      />
    </div>
  );
}

/** Requires the local assistant model for every member of the organization. */
function AssistantPolicyForm({
  client,
  organization,
  t,
  onError,
  onSaved,
}: PanelProps & { onSaved: () => void }) {
  const [localOnly, setLocalOnly] = useState<boolean | null>(null);
  useEffect(() => {
    client.assistantPolicy(organization).then((loaded) => {
      setLocalOnly(loaded.localOnly);
    }, onError);
  }, [client, organization, onError]);
  if (localOnly === null) return null;
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        client.setAssistantPolicy(organization, localOnly).then((saved) => {
          setLocalOnly(saved.localOnly);
          onSaved();
        }, onError);
      }}
    >
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          checked={localOnly}
          onChange={(event) => {
            setLocalOnly(event.target.checked);
          }}
        />
        {t.assistantLocalOnly}
      </label>
      <p className="text-sm text-muted">{t.assistantLocalOnlyHint}</p>
      <button type="submit" className="self-start rounded-lg bg-accent px-3 py-2 text-on-accent">
        {t.saveAssistantPolicy}
      </button>
    </form>
  );
}

/** Message trace of the last day, limited by admin-api to the organization's domains. */
function Trace({ client, organization, t, onError }: PanelProps) {
  const [search, setSearch] = useState('');
  const [events, setEvents] = useState<TraceEvent[] | null>(null);
  return (
    <div className="flex flex-col gap-3">
      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (search.trim()) client.trace(organization, search).then(setEvents, onError);
        }}
      >
        <input
          aria-label={t.traceSearch}
          placeholder={t.traceSearch}
          className="flex-1 rounded-lg border border-line bg-canvas px-3 py-2"
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
          }}
        />
        <button type="submit" className="rounded-lg bg-accent px-3 py-2 text-on-accent">
          {t.search}
        </button>
      </form>
      {events?.length === 0 ? <p>{t.empty}</p> : null}
      {events && events.length > 0 ? (
        <table className="w-full text-left">
          <thead>
            <tr>
              <th>{t.when}</th>
              <th>{t.event}</th>
              <th>{t.sender}</th>
              <th>{t.recipient}</th>
              <th>{t.status}</th>
            </tr>
          </thead>
          <tbody>
            {events.map((entry, index) => (
              <tr key={`${entry.at}-${String(index)}`}>
                <td>{entry.at.replace('T', ' ').slice(0, 19)}</td>
                <td>{entry.event}</td>
                <td>{entry.sender ?? '—'}</td>
                <td>{entry.recipient ?? '—'}</td>
                <td>{entry.status ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
    </div>
  );
}

/** Quarantined (Junk) messages: headers only; the content is never shown (ADR-0029). */
function Quarantine({ client, organization, t, onError, onSaved }: PanelProps & { onSaved: () => void }) {
  const [listing, setListing] = useState<QuarantineListing | null>(null);
  const load = useCallback(() => {
    client.quarantine(organization).then(setListing, onError);
  }, [client, organization, onError]);
  useEffect(load, [load]);
  if (!listing) return null;
  const act = (action: Promise<void>) => {
    action.then(() => {
      onSaved();
      load();
    }, onError);
  };
  return (
    <div className="flex flex-col gap-3">
      {listing.failed > 0 ? <p>{t.quarantinePartial.replace('{n}', String(listing.failed))}</p> : null}
      {listing.messages.length === 0 ? <p>{t.empty}</p> : null}
      {listing.messages.length > 0 ? (
        <table className="w-full text-left">
          <thead>
            <tr>
              <th>{t.when}</th>
              <th>{t.quarantineMailbox}</th>
              <th>{t.sender}</th>
              <th>{t.quarantineSubject}</th>
              <th>{t.quarantineScore}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {listing.messages.map((message) => (
              <tr key={`${message.mailboxId}/${message.id}`}>
                <td>{message.receivedAt.replace('T', ' ').slice(0, 19)}</td>
                <td>{message.mailbox}</td>
                <td>{message.from || '—'}</td>
                <td>{message.subject || '—'}</td>
                <td>{message.spamScore === null ? '—' : String(message.spamScore)}</td>
                <td className="flex gap-2">
                  <button
                    type="button"
                    className={button}
                    onClick={() => {
                      act(client.releaseQuarantined(organization, message.mailboxId, message.id));
                    }}
                  >
                    {t.quarantineRelease}
                  </button>
                  <button
                    type="button"
                    className={button}
                    onClick={() => {
                      act(client.deleteQuarantined(organization, message.mailboxId, message.id));
                    }}
                  >
                    {t.quarantineDelete}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
    </div>
  );
}

function Audit({ client, organization, t, onError }: PanelProps) {
  const [records, setRecords] = useState<AuditRecord[]>([]);
  useEffect(() => {
    client.audit(organization).then(setRecords, onError);
  }, [client, organization, onError]);
  return (
    <table className="w-full text-left">
      <thead>
        <tr>
          <th>{t.when}</th>
          <th>{t.actor}</th>
          <th>{t.operation}</th>
          <th>{t.outcome}</th>
        </tr>
      </thead>
      <tbody>
        {records.map((record) => (
          <tr key={record.id}>
            <td>{record.at.replace('T', ' ').slice(0, 19)}</td>
            <td>{record.actor}</td>
            <td>
              {record.operation}
              {record.target ? ` (${record.target})` : ''}
            </td>
            <td>
              {t[record.outcome]}
              {record.reason ? ` — ${record.reason}` : ''}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
