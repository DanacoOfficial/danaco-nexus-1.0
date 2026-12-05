// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/settings/crypto-section.tsx
// Responsibility:   Implements crypto-section.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use client';

import {
  type ClientTranslator,
  createClientTranslator,
  describeError,
  type OwnKey,
  type PeerKey,
  type Protocol,
} from '@nexus-mail/client-core';
import { useMemo, useState, useSyncExternalStore } from 'react';
import { cryptoServiceFor } from '../../client/crypto';
import type { SettingsContext } from './context';

const field = 'rounded-lg border border-line bg-canvas px-3 py-2';
const primary = 'rounded-xl bg-accent px-4 py-2 font-semibold text-on-accent disabled:opacity-50';
const quiet = 'rounded-lg px-3 py-1 text-accent hover:bg-hover';
const danger = 'rounded-lg px-3 py-1 text-danger hover:bg-hover';

function say(translator: ClientTranslator, error: unknown): string {
  const human = describeError(error);
  return translator.t(human.key, human.params);
}

const protocolName = (translator: ClientTranslator, protocol: Protocol): string =>
  protocol === 'openpgp' ? translator.t('crypto.protocolOpenpgp') : translator.t('crypto.protocolSmime');

type Mode = 'generate' | 'pgp' | 'smime';

function KeyMaker(props: {
  translator: ClientTranslator;
  accountId: string;
  email: string;
  onProblem: (message: string | null) => void;
}) {
  const { translator } = props;
  const t = translator.t;
  const service = cryptoServiceFor(props.accountId);
  const [mode, setMode] = useState<Mode>('generate');
  const [name, setName] = useState('');
  const [email, setEmail] = useState(props.email);
  const [passphrase, setPassphrase] = useState('');
  const [armored, setArmored] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [filePassword, setFilePassword] = useState('');
  const [busy, setBusy] = useState(false);

  const ready =
    passphrase.length >= 8 &&
    (mode === 'generate'
      ? name.trim() !== '' && email.trim() !== ''
      : mode === 'pgp'
        ? armored.trim() !== ''
        : file !== null);

  async function run() {
    props.onProblem(null);
    setBusy(true);
    try {
      if (mode === 'generate') await service.generate({ name: name.trim(), email: email.trim(), passphrase });
      else if (mode === 'pgp') await service.importPgp(armored, passphrase, false);
      else if (file) await service.importSmime(new Uint8Array(await file.arrayBuffer()), filePassword, passphrase);
      setPassphrase('');
      setArmored('');
      setFilePassword('');
      setFile(null);
    } catch (error) {
      props.onProblem(say(translator, error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      className="flex flex-col gap-3 rounded-xl border border-line p-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (ready) void run();
      }}
    >
      <select
        aria-label={t('crypto.generate')}
        className={field}
        value={mode}
        onChange={(event) => {
          setMode(event.target.value as Mode);
        }}
      >
        <option value="generate">{t('crypto.generate')}</option>
        <option value="pgp">{t('crypto.importPgp')}</option>
        <option value="smime">{t('crypto.importSmime')}</option>
      </select>
      {mode === 'generate' ? (
        <>
          <label className="flex flex-col gap-1">
            <span className="text-muted">{t('crypto.generateName')}</span>
            <input
              className={field}
              value={name}
              onChange={(event) => {
                setName(event.target.value);
              }}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-muted">{t('crypto.generateEmail')}</span>
            <input
              className={field}
              type="email"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
              }}
            />
          </label>
        </>
      ) : null}
      {mode === 'pgp' ? (
        <label className="flex flex-col gap-1">
          <span className="text-muted">{t('crypto.importPgpText')}</span>
          <textarea
            className={`${field} min-h-32 font-mono`}
            value={armored}
            onChange={(event) => {
              setArmored(event.target.value);
            }}
          />
        </label>
      ) : null}
      {mode === 'smime' ? (
        <>
          <label className="flex flex-col gap-1">
            <span className="text-muted">{t('crypto.importFile')}</span>
            <input
              type="file"
              accept=".p12,.pfx,application/x-pkcs12"
              onChange={(event) => {
                setFile(event.target.files?.[0] ?? null);
              }}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-muted">{t('crypto.importFilePassword')}</span>
            <input
              className={field}
              type="password"
              autoComplete="off"
              value={filePassword}
              onChange={(event) => {
                setFilePassword(event.target.value);
              }}
            />
          </label>
        </>
      ) : null}
      <label className="flex flex-col gap-1">
        <span className="text-muted">
          {mode === 'smime'
            ? t('crypto.importSmimePassphrase')
            : mode === 'pgp'
              ? t('crypto.importPgpPassphrase')
              : t('crypto.generatePassphrase')}
        </span>
        <input
          className={field}
          type="password"
          autoComplete="new-password"
          value={passphrase}
          onChange={(event) => {
            setPassphrase(event.target.value);
          }}
        />
        <span className="text-muted">{t('crypto.generateHint')}</span>
      </label>
      <button type="submit" className={`${primary} self-start`} disabled={!ready || busy}>
        {mode === 'generate'
          ? t('crypto.generate')
          : mode === 'pgp'
            ? t('crypto.importPgp')
            : t('crypto.importSmime')}
      </button>
    </form>
  );
}

function OwnKeyItem(props: {
  translator: ClientTranslator;
  accountId: string;
  keyInfo: OwnKey;
  onProblem: (message: string | null) => void;
}) {
  const { translator, keyInfo: key } = props;
  const t = translator.t;
  const service = cryptoServiceFor(props.accountId);
  const [secret, setSecret] = useState<string | null>(null);
  const [setup, setSetup] = useState<{ message: string; passphrase: string } | null>(null);
  const [confirming, setConfirming] = useState(false);

  function guarded(action: () => Promise<void>) {
    props.onProblem(null);
    action().catch((error: unknown) => {
      props.onProblem(say(translator, error));
    });
  }

  return (
    <li className="flex flex-col gap-2 px-3 py-3">
      <p>
        <strong>{key.emails.join(', ') || key.name}</strong> · {protocolName(translator, key.protocol)} ·{' '}
        {key.algorithm} ·{' '}
        {key.expires ? t('crypto.expires', { date: key.expires.slice(0, 10) }) : t('crypto.neverExpires')}
      </p>
      <p className="text-muted">
        {t('crypto.fingerprint')}: <code className="break-all">{key.fingerprint}</code>
        {key.published ? ` · ${t('crypto.published')}` : ''}
        {key.active ? ` · ${t('crypto.active')}` : ''}
      </p>
      {!key.backedUp ? (
        <p role="alert" className="text-danger">
          {t('crypto.backupMissing')}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        {/* An S/MIME identity comes from a .p12 file the person keeps; only an OpenPGP key has a backup to write. */}
        {key.protocol === 'openpgp' ? (
          <button
            type="button"
            className={quiet}
            onClick={() => {
              guarded(async () => {
                setSecret(await service.backup(key.id));
              });
            }}
          >
            {t('crypto.backup')}
          </button>
        ) : null}
        {!key.active ? (
          <button
            type="button"
            className={quiet}
            onClick={() => {
              service.makeActive(key.id);
            }}
          >
            {t('crypto.makeActive')}
          </button>
        ) : null}
        {key.protocol === 'openpgp' ? (
          <>
            <button
              type="button"
              className={quiet}
              onClick={() => {
                guarded(() => (key.published ? service.withdraw(key.id) : service.publish(key.id)));
              }}
            >
              {key.published ? t('crypto.withdraw') : t('crypto.publish')}
            </button>
            <button
              type="button"
              className={quiet}
              onClick={() => {
                guarded(async () => {
                  setSetup(await service.setupMessage(key.id));
                });
              }}
            >
              {t('crypto.setupMessage')}
            </button>
          </>
        ) : null}
        <button
          type="button"
          className={danger}
          onClick={() => {
            setConfirming(true);
          }}
        >
          {t('crypto.delete')}
        </button>
      </div>
      {confirming ? (
        <div role="alertdialog" aria-label={t('crypto.deleteTitle')} className="flex flex-wrap items-center gap-3 rounded-lg bg-subtle p-3">
          <span>{t('crypto.deleteTitle')}</span>
          <button
            type="button"
            className={danger}
            onClick={() => {
              service.removeOwn(key.id);
              setConfirming(false);
            }}
          >
            {t('crypto.delete')}
          </button>
          <button
            type="button"
            className={quiet}
            onClick={() => {
              setConfirming(false);
            }}
          >
            {t('actions.cancel')}
          </button>
        </div>
      ) : null}
      {key.protocol === 'openpgp' ? <p className="text-muted">{t('crypto.publishNote')}</p> : null}
      {secret !== null ? (
        <div className="flex flex-col gap-2 rounded-lg bg-subtle p-3">
          <p role="alert">{t('crypto.backupWarning')}</p>
          <textarea
            aria-label={t('crypto.backup')}
            readOnly
            className={`${field} min-h-32 font-mono`}
            value={secret}
            onFocus={(event) => {
              event.target.select();
            }}
          />
          <button
            type="button"
            className={`${primary} self-start`}
            onClick={() => {
              service.confirmBackup(key.id);
              setSecret(null);
            }}
          >
            {t('crypto.backupDone')}
          </button>
        </div>
      ) : null}
      {setup ? (
        <div className="flex flex-col gap-2 rounded-lg bg-subtle p-3">
          <label className="flex flex-col gap-1">
            <span className="text-muted">{t('crypto.setupMessage')}</span>
            <textarea readOnly className={`${field} min-h-32 font-mono`} value={setup.message} />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-muted">{t('crypto.setupPassphrase')}</span>
            <input readOnly className={field} value={setup.passphrase} />
          </label>
          <button
            type="button"
            className={`${quiet} self-start`}
            onClick={() => {
              setSetup(null);
            }}
          >
            {t('actions.close')}
          </button>
        </div>
      ) : null}
    </li>
  );
}

function Peers(props: { translator: ClientTranslator; accountId: string; onProblem: (message: string | null) => void }) {
  const { translator } = props;
  const t = translator.t;
  const service = cryptoServiceFor(props.accountId);
  const state = useSyncExternalStore(service.subscribe, service.snapshot, service.snapshot);
  const [text, setText] = useState('');
  const [email, setEmail] = useState('');

  const sourceName = (source: PeerKey['source']): string =>
    source === 'autocrypt'
      ? t('crypto.sourceAutocrypt')
      : source === 'directory'
        ? t('crypto.sourceDirectory')
        : source === 'message'
          ? t('crypto.sourceMessage')
          : t('crypto.sourceImported');

  return (
    <>
      <h3 className="font-semibold">{t('crypto.sectionPeers')}</h3>
      {state.peers.length === 0 ? (
        <p className="text-muted">{t('crypto.peersEmpty')}</p>
      ) : (
        <ul className="flex flex-col divide-y divide-line rounded-xl border border-line">
          {state.peers.map((peer) => (
            <li key={`${peer.email}:${peer.fingerprint}`} className="flex flex-col gap-1 px-3 py-3">
              <p>
                <strong>{peer.email}</strong> · {protocolName(translator, peer.protocol)} · {sourceName(peer.source)}
              </p>
              <p className="text-muted">
                {t('crypto.fingerprint')}: <code className="break-all">{peer.fingerprint}</code>
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <label className="flex items-center gap-1">
                  <input
                    type="checkbox"
                    checked={peer.verified}
                    onChange={(event) => {
                      service.setVerified(peer, event.target.checked);
                    }}
                  />
                  {t('crypto.markVerified')}
                </label>
                <button
                  type="button"
                  className={danger}
                  onClick={() => {
                    service.removePeer(peer);
                  }}
                >
                  {t('crypto.delete')}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <form
        className="flex flex-col gap-3 rounded-xl border border-line p-4"
        onSubmit={(event) => {
          event.preventDefault();
          props.onProblem(null);
          service
            .importPeer(text, email.trim() || undefined)
            .then(() => {
              setText('');
              setEmail('');
            })
            .catch((error: unknown) => {
              props.onProblem(say(translator, error));
            });
        }}
      >
        <label className="flex flex-col gap-1">
          <span className="text-muted">{t('crypto.importPeerText')}</span>
          <textarea
            className={`${field} min-h-24 font-mono`}
            value={text}
            onChange={(event) => {
              setText(event.target.value);
            }}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-muted">{t('crypto.generateEmail')}</span>
          <input
            className={field}
            type="email"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
            }}
          />
        </label>
        <button type="submit" className={`${primary} self-start`} disabled={text.trim() === ''}>
          {t('crypto.importPeer')}
        </button>
      </form>
    </>
  );
}

/** The section "Encryption" of the settings (ADR-0096): own keys, keys of correspondents, locking. */
export function CryptoSection({ locale, mail, email, keyAccountId }: SettingsContext) {
  const accountId = keyAccountId ?? mail.accountId;
  const translator = useMemo(
    () =>
      createClientTranslator(
        locale.toLowerCase().startsWith('en') ? 'en' : 'pl',
        Intl.DateTimeFormat().resolvedOptions().timeZone,
      ),
    [locale],
  );
  const t = translator.t;
  const service = cryptoServiceFor(accountId);
  const state = useSyncExternalStore(service.subscribe, service.snapshot, service.snapshot);
  const [problem, setProblem] = useState<string | null>(null);

  return (
    <div className="flex flex-col gap-4">
      <p className="text-muted">{t('crypto.intro')}</p>
      {problem ? (
        <p role="alert" className="text-danger">
          {problem}
        </p>
      ) : null}
      <h3 className="font-semibold">{t('crypto.sectionOwn')}</h3>
      {state.own.length === 0 ? (
        <p className="text-muted">{t('crypto.empty')}</p>
      ) : (
        <ul className="flex flex-col divide-y divide-line rounded-xl border border-line">
          {state.own.map((key) => (
            <OwnKeyItem
              key={key.id}
              translator={translator}
              accountId={accountId}
              keyInfo={key}
              onProblem={setProblem}
            />
          ))}
        </ul>
      )}
      <KeyMaker translator={translator} accountId={accountId} email={email} onProblem={setProblem} />
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          checked={state.autocrypt}
          onChange={(event) => {
            service.setAutocrypt(event.target.checked);
          }}
        />
        {t('crypto.autocrypt')}
      </label>
      <p className="text-muted">{t('crypto.autocryptHint')}</p>
      <p role="status" className="text-muted">
        {state.unlocked.length > 0 ? t('crypto.unlocked', { count: state.unlocked.length }) : t('crypto.locked')}
      </p>
      <button
        type="button"
        className={`${quiet} self-start`}
        disabled={state.unlocked.length === 0}
        onClick={() => {
          service.lock();
        }}
      >
        {t('crypto.lock')}
      </button>
      <Peers translator={translator} accountId={accountId} onProblem={setProblem} />
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
