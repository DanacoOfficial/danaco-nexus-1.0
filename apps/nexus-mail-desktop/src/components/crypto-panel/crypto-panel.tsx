// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/components/crypto-panel/crypto-panel.tsx
// Responsibility:   Implements crypto-panel.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useState } from 'react';
import { Button, ConfirmAction, EmptyState, Input, Select, Textarea } from '@nexus-mail/design-system/web';
import { describeError, type OwnKey, type PeerKey, type Protocol } from '@nexus-mail/client-core';
import { useObservable } from '@nexus-mail/client-core/react';
import { useApp } from '../../app-context.js';
import { cryptoService } from '../../crypto.js';
import '../identities-panel/identities-panel.css';

type Translate = ReturnType<typeof useApp>['translator']['t'];

function say(t: Translate, error: unknown): string {
  const human = describeError(error);
  return t(human.key, human.params);
}

function expiry(t: Translate, key: OwnKey | PeerKey): string {
  return key.expires ? t('crypto.expires', { date: key.expires.slice(0, 10) }) : t('crypto.neverExpires');
}

function protocolName(t: Translate, protocol: Protocol): string {
  return protocol === 'openpgp' ? t('crypto.protocolOpenpgp') : t('crypto.protocolSmime');
}

type Mode = 'generate' | 'pgp' | 'smime';

/** The part of the key screen that makes a key: an OpenPGP key, or a file of an S/MIME identity. */
function KeyMaker(props: { onProblem: (message: string | null) => void }) {
  const { ownAccount, translator, identities } = useApp();
  const t = translator.t;
  const service = cryptoService(ownAccount);
  const [mode, setMode] = useState<Mode>('generate');
  const [name, setName] = useState('');
  const [email, setEmail] = useState(identities[0]?.email ?? '');
  const [passphrase, setPassphrase] = useState('');
  const [armored, setArmored] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [filePassword, setFilePassword] = useState('');
  const [busy, setBusy] = useState(false);

  const run = async () => {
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
      props.onProblem(say(t, error));
    } finally {
      setBusy(false);
    }
  };

  const ready =
    passphrase.length >= 8 &&
    (mode === 'generate'
      ? name.trim() !== '' && email.trim() !== ''
      : mode === 'pgp'
        ? armored.trim() !== ''
        : file !== null);
  const passphraseLabel =
    mode === 'smime'
      ? t('crypto.importSmimePassphrase')
      : mode === 'pgp'
        ? t('crypto.importPgpPassphrase')
        : t('crypto.generatePassphrase');

  return (
    <form
      className="identities-panel-form"
      onSubmit={(event) => {
        event.preventDefault();
        if (ready) void run();
      }}
    >
      <Select
        label={t('crypto.generate')}
        value={mode}
        options={[
          { value: 'generate', label: t('crypto.generate') },
          { value: 'pgp', label: t('crypto.importPgp') },
          { value: 'smime', label: t('crypto.importSmime') },
        ]}
        onChange={(event) => {
          setMode(event.target.value as Mode);
        }}
      />
      {mode === 'generate' ? (
        <>
          <Input
            label={t('crypto.generateName')}
            value={name}
            onChange={(event) => {
              setName(event.target.value);
            }}
          />
          <Input
            label={t('crypto.generateEmail')}
            type="email"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
            }}
          />
        </>
      ) : null}
      {mode === 'pgp' ? (
        <Textarea
          label={t('crypto.importPgpText')}
          rows={6}
          value={armored}
          onChange={(event) => {
            setArmored(event.target.value);
          }}
        />
      ) : null}
      {mode === 'smime' ? (
        <>
          <Input
            label={t('crypto.importFile')}
            type="file"
            accept=".p12,.pfx,application/x-pkcs12"
            onChange={(event) => {
              setFile(event.target.files?.[0] ?? null);
            }}
          />
          <Input
            label={t('crypto.importFilePassword')}
            type="password"
            autoComplete="off"
            value={filePassword}
            onChange={(event) => {
              setFilePassword(event.target.value);
            }}
          />
        </>
      ) : null}
      <Input
        label={passphraseLabel}
        type="password"
        autoComplete="new-password"
        hint={t('crypto.generateHint')}
        value={passphrase}
        onChange={(event) => {
          setPassphrase(event.target.value);
        }}
      />
      <div className="settings-view-actions">
        <Button type="submit" variant="primary" loading={busy} disabled={!ready}>
          {mode === 'generate' ? t('crypto.generate') : mode === 'pgp' ? t('crypto.importPgp') : t('crypto.importSmime')}
        </Button>
      </div>
    </form>
  );
}

/** One key of the person: details, the backup that has to be confirmed, publishing, transfer and removal. */
function OwnKeyItem(props: { keyInfo: OwnKey; onProblem: (message: string | null) => void }) {
  const { ownAccount, translator } = useApp();
  const t = translator.t;
  const service = cryptoService(ownAccount);
  const key = props.keyInfo;
  const [secret, setSecret] = useState<string | null>(null);
  const [setup, setSetup] = useState<{ message: string; passphrase: string } | null>(null);

  const guarded = (action: () => Promise<void>) => {
    props.onProblem(null);
    action().catch((error: unknown) => {
      props.onProblem(say(t, error));
    });
  };

  return (
    <li className="identities-panel-item">
      <p className="identities-panel-address">
        <strong>{key.emails.join(', ') || key.name}</strong> · {protocolName(t, key.protocol)} · {key.algorithm} ·{' '}
        {expiry(t, key)}
      </p>
      <p className="settings-view-hint">
        {t('crypto.fingerprint')}: <code>{key.fingerprint}</code>
        {key.published ? ` · ${t('crypto.published')}` : ''}
        {key.active ? ` · ${t('crypto.active')}` : ''}
      </p>
      {!key.backedUp ? (
        <p className="settings-view-hint" role="alert">
          {t('crypto.backupMissing')}
        </p>
      ) : null}
      <div className="settings-view-actions">
        {/* An S/MIME identity comes from a .p12 file the person keeps; only an OpenPGP key has a backup to write. */}
        {key.protocol === 'openpgp' ? (
          <Button
            onClick={() => {
              guarded(async () => {
                setSecret(await service.backup(key.id));
              });
            }}
          >
            {t('crypto.backup')}
          </Button>
        ) : null}
        {!key.active ? (
          <Button
            onClick={() => {
              service.makeActive(key.id);
            }}
          >
            {t('crypto.makeActive')}
          </Button>
        ) : null}
        {key.protocol === 'openpgp' ? (
          <>
            <Button
              onClick={() => {
                guarded(() => (key.published ? service.withdraw(key.id) : service.publish(key.id)));
              }}
            >
              {key.published ? t('crypto.withdraw') : t('crypto.publish')}
            </Button>
            <Button
              onClick={() => {
                guarded(async () => {
                  setSetup(await service.setupMessage(key.id));
                });
              }}
            >
              {t('crypto.setupMessage')}
            </Button>
          </>
        ) : null}
        <ConfirmAction
          label={t('crypto.delete')}
          title={t('crypto.deleteTitle')}
          target={key.emails.join(', ') || key.fingerprint}
          confirmLabel={t('crypto.delete')}
          cancelLabel={t('actions.cancel')}
          closeLabel={t('actions.close')}
          variant="danger"
          onConfirm={() => {
            service.removeOwn(key.id);
          }}
        />
      </div>
      {key.protocol === 'openpgp' ? <p className="settings-view-hint">{t('crypto.publishNote')}</p> : null}
      {secret !== null ? (
        <div className="identities-panel-form">
          <p className="settings-view-hint" role="alert">
            {t('crypto.backupWarning')}
          </p>
          <Textarea
            label={t('crypto.backup')}
            readOnly
            rows={6}
            value={secret}
            onFocus={(event) => {
              event.target.select();
            }}
          />
          <div className="settings-view-actions">
            <Button
              variant="primary"
              onClick={() => {
                service.confirmBackup(key.id);
                setSecret(null);
              }}
            >
              {t('crypto.backupDone')}
            </Button>
          </div>
        </div>
      ) : null}
      {setup ? (
        <div className="identities-panel-form">
          <Textarea label={t('crypto.setupMessage')} readOnly rows={6} value={setup.message} />
          <Input label={t('crypto.setupPassphrase')} readOnly value={setup.passphrase} />
          <div className="settings-view-actions">
            <Button
              onClick={() => {
                setSetup(null);
              }}
            >
              {t('actions.close')}
            </Button>
          </div>
        </div>
      ) : null}
    </li>
  );
}

/** Keys of correspondents: add one, confirm its fingerprint, remove it. */
function Peers(props: { onProblem: (message: string | null) => void }) {
  const { ownAccount, translator } = useApp();
  const t = translator.t;
  const service = cryptoService(ownAccount);
  const state = useObservable(service);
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
      <h3>{t('crypto.sectionPeers')}</h3>
      {state.peers.length === 0 ? (
        <EmptyState title={t('crypto.peersEmpty')} />
      ) : (
        <ul className="identities-panel-list">
          {state.peers.map((peer) => (
            <li key={`${peer.email}:${peer.fingerprint}`} className="identities-panel-item">
              <p className="identities-panel-address">
                <strong>{peer.email}</strong> · {protocolName(t, peer.protocol)} · {sourceName(peer.source)}
              </p>
              <p className="settings-view-hint">
                {t('crypto.fingerprint')}: <code>{peer.fingerprint}</code>
              </p>
              <label className="settings-view-check">
                <input
                  type="checkbox"
                  checked={peer.verified}
                  onChange={(event) => {
                    service.setVerified(peer, event.target.checked);
                  }}
                />
                {t('crypto.markVerified')}
              </label>
              <ConfirmAction
                label={t('crypto.delete')}
                title={t('crypto.deletePeerTitle')}
                target={peer.email}
                confirmLabel={t('crypto.delete')}
                cancelLabel={t('actions.cancel')}
                closeLabel={t('actions.close')}
                variant="danger"
                onConfirm={() => {
                  service.removePeer(peer);
                }}
              />
            </li>
          ))}
        </ul>
      )}
      <form
        className="identities-panel-form"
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
              props.onProblem(say(t, error));
            });
        }}
      >
        <Textarea
          label={t('crypto.importPeerText')}
          rows={5}
          value={text}
          onChange={(event) => {
            setText(event.target.value);
          }}
        />
        <Input
          label={t('crypto.generateEmail')}
          type="email"
          value={email}
          onChange={(event) => {
            setEmail(event.target.value);
          }}
        />
        <div className="settings-view-actions">
          <Button type="submit" disabled={text.trim() === ''}>
            {t('crypto.importPeer')}
          </Button>
        </div>
      </form>
    </>
  );
}

/** The section "Encryption" of the settings (ADR-0096): own keys, keys of correspondents, locking. */
export function CryptoPanel() {
  const { ownAccount, translator } = useApp();
  const t = translator.t;
  const service = cryptoService(ownAccount);
  const state = useObservable(service);
  const [problem, setProblem] = useState<string | null>(null);

  return (
    <div className="identities-panel">
      <p className="settings-view-hint">{t('crypto.intro')}</p>
      {problem ? <p role="alert">{problem}</p> : null}
      <h3>{t('crypto.sectionOwn')}</h3>
      {state.own.length === 0 ? (
        <EmptyState title={t('crypto.empty')} />
      ) : (
        <ul className="identities-panel-list">
          {state.own.map((key) => (
            <OwnKeyItem key={key.id} keyInfo={key} onProblem={setProblem} />
          ))}
        </ul>
      )}
      <KeyMaker onProblem={setProblem} />
      <label className="settings-view-check">
        <input
          type="checkbox"
          checked={state.autocrypt}
          onChange={(event) => {
            service.setAutocrypt(event.target.checked);
          }}
        />
        {t('crypto.autocrypt')}
      </label>
      <p className="settings-view-hint">{t('crypto.autocryptHint')}</p>
      <p className="settings-view-hint" role="status">
        {state.unlocked.length > 0 ? t('crypto.unlocked', { count: state.unlocked.length }) : t('crypto.locked')}
      </p>
      <div className="settings-view-actions">
        <Button
          disabled={state.unlocked.length === 0}
          onClick={() => {
            service.lock();
          }}
        >
          {t('crypto.lock')}
        </Button>
      </div>
      <Peers onProblem={setProblem} />
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
