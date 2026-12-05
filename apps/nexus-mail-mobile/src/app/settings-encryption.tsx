// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/app/settings-encryption.tsx
// Responsibility:   Implements settings-encryption.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import * as Sharing from 'expo-sharing';
import {
  Button,
  Chip,
  ConfirmAction,
  Input,
  type NativeTheme,
  useStyles,
} from '@nexus-mail/design-system/native-ui';
import {
  type ClientTranslator,
  describeError,
  type OwnKey,
  type PeerKey,
  type Protocol,
} from '@nexus-mail/client-core';
import { useObservable } from '@nexus-mail/client-core/react';
import { Screen } from '../components/screen';
import { useAccount } from '../runtime/account-provider';
import { cryptoService } from '../runtime/crypto';
import { useUi } from '../runtime/ui-context';
import { pickFiles, readFile, saveToCache } from '../share/files';

function createStyles(theme: NativeTheme) {
  const { color, space, fontSize, fontWeight } = theme;
  return {
    body: { gap: space[3], padding: space[4] },
    hint: { color: color.textSecondary, fontFamily: theme.fontFamily, fontSize: fontSize.sm },
    heading: { color: color.text, fontFamily: theme.fontFamily, fontSize: fontSize.lg, fontWeight: fontWeight.semibold },
    item: { gap: space[2], padding: space[3], borderWidth: 1, borderColor: color.border, borderRadius: theme.radius.md },
    title: { color: color.text, fontFamily: theme.fontFamily, fontSize: fontSize.md, fontWeight: fontWeight.semibold },
    row: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
    problem: { color: color.textDanger, fontFamily: theme.fontFamily },
  } as const;
}

type Mode = 'generate' | 'pgp' | 'smime';

const protocolName = (translator: ClientTranslator, protocol: Protocol): string =>
  protocol === 'openpgp' ? translator.t('crypto.protocolOpenpgp') : translator.t('crypto.protocolSmime');

function say(translator: ClientTranslator, error: unknown): string {
  const human = describeError(error);
  return translator.t(human.key, human.params);
}

/** The section "Encryption" of the settings (ADR-0096): own keys, keys of correspondents, locking. */
export default function EncryptionScreen() {
  const styles = useStyles(createStyles);
  const { ownAccount, identities } = useAccount();
  const { translator } = useUi();
  const t = translator.t;
  const service = cryptoService(ownAccount);
  const state = useObservable(service);
  const [problem, setProblem] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>('generate');
  const [name, setName] = useState('');
  const [email, setEmail] = useState(identities[0]?.email ?? '');
  const [passphrase, setPassphrase] = useState('');
  const [armored, setArmored] = useState('');
  const [fileName, setFileName] = useState<string | null>(null);
  const [filePath, setFilePath] = useState<string | null>(null);
  const [filePassword, setFilePassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [backupFor, setBackupFor] = useState<string | null>(null);
  const [setup, setSetup] = useState<{ id: string; message: string; passphrase: string } | null>(null);
  const [peerText, setPeerText] = useState('');
  const [peerEmail, setPeerEmail] = useState('');

  const guarded = (action: () => Promise<void>) => {
    setProblem(null);
    action().catch((error: unknown) => {
      setProblem(say(translator, error));
    });
  };

  const ready =
    passphrase.length >= 8 &&
    (mode === 'generate'
      ? name.trim() !== '' && email.trim() !== ''
      : mode === 'pgp'
        ? armored.trim() !== ''
        : filePath !== null);

  const make = async () => {
    setProblem(null);
    setBusy(true);
    try {
      if (mode === 'generate') await service.generate({ name: name.trim(), email: email.trim(), passphrase });
      else if (mode === 'pgp') await service.importPgp(armored, passphrase, false);
      else if (filePath) await service.importSmime(await readFile(filePath), filePassword, passphrase);
      setPassphrase('');
      setArmored('');
      setFilePassword('');
      setFilePath(null);
      setFileName(null);
    } catch (error) {
      setProblem(say(translator, error));
    } finally {
      setBusy(false);
    }
  };

  const share = async (fileTitle: string, text: string) => {
    const uri = saveToCache(fileTitle, new TextEncoder().encode(text));
    await Sharing.shareAsync(uri, { mimeType: 'text/plain', dialogTitle: fileTitle });
  };

  const sourceName = (source: PeerKey['source']): string =>
    source === 'autocrypt'
      ? t('crypto.sourceAutocrypt')
      : source === 'directory'
        ? t('crypto.sourceDirectory')
        : source === 'message'
          ? t('crypto.sourceMessage')
          : t('crypto.sourceImported');

  const ownItem = (key: OwnKey) => (
    <View key={key.id} style={styles.item}>
      <Text style={styles.title}>
        {key.emails.join(', ') || key.name} · {protocolName(translator, key.protocol)} · {key.algorithm}
      </Text>
      <Text style={styles.hint}>
        {key.expires ? t('crypto.expires', { date: key.expires.slice(0, 10) }) : t('crypto.neverExpires')}
        {key.published ? ` · ${t('crypto.published')}` : ''}
        {key.active ? ` · ${t('crypto.active')}` : ''}
      </Text>
      <Text style={styles.hint} selectable>
        {t('crypto.fingerprint')}: {key.fingerprint}
      </Text>
      {!key.backedUp ? (
        <Text style={styles.problem} accessibilityRole="alert">
          {t('crypto.backupMissing')}
        </Text>
      ) : null}
      <View style={styles.row}>
        {/* An S/MIME identity comes from a .p12 file the person keeps; only an OpenPGP key has a backup to write. */}
        {key.protocol === 'openpgp' ? (
          <Button
            title={t('crypto.backup')}
            size="sm"
            onPress={() => {
              guarded(async () => {
                const secret = await service.backup(key.id);
                setBackupFor(key.id);
                await share(`${key.emails[0] ?? 'klucz'}-kopia.asc`, secret);
              });
            }}
          />
        ) : null}
        {!key.active ? (
          <Button
            title={t('crypto.makeActive')}
            size="sm"
            onPress={() => {
              service.makeActive(key.id);
            }}
          />
        ) : null}
        {key.protocol === 'openpgp' ? (
          <>
            <Button
              title={key.published ? t('crypto.withdraw') : t('crypto.publish')}
              size="sm"
              onPress={() => {
                guarded(() => (key.published ? service.withdraw(key.id) : service.publish(key.id)));
              }}
            />
            <Button
              title={t('crypto.setupMessage')}
              size="sm"
              onPress={() => {
                guarded(async () => {
                  setSetup({ id: key.id, ...(await service.setupMessage(key.id)) });
                });
              }}
            />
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
          size="sm"
          onConfirm={() => {
            service.removeOwn(key.id);
          }}
        />
      </View>
      {key.protocol === 'openpgp' ? <Text style={styles.hint}>{t('crypto.publishNote')}</Text> : null}
      {backupFor === key.id ? (
        <View style={styles.item}>
          <Text style={styles.hint}>{t('crypto.backupWarning')}</Text>
          <Button
            title={t('crypto.backupDone')}
            variant="primary"
            onPress={() => {
              service.confirmBackup(key.id);
              setBackupFor(null);
            }}
          />
        </View>
      ) : null}
      {setup?.id === key.id ? (
        <View style={styles.item}>
          <Input label={t('crypto.setupMessage')} value={setup.message} multiline editable={false} onChangeText={() => undefined} />
          <Input label={t('crypto.setupPassphrase')} value={setup.passphrase} editable={false} onChangeText={() => undefined} />
          <View style={styles.row}>
            <Button
              title={t('crypto.setupMessage')}
              size="sm"
              onPress={() => {
                guarded(() => share('autocrypt-setup.asc', setup.message));
              }}
            />
            <Button
              title={t('actions.close')}
              size="sm"
              variant="ghost"
              onPress={() => {
                setSetup(null);
              }}
            />
          </View>
        </View>
      ) : null}
    </View>
  );

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <Text style={styles.hint}>{t('crypto.intro')}</Text>
        {problem ? (
          <Text style={styles.problem} accessibilityRole="alert">
            {problem}
          </Text>
        ) : null}
        <Text style={styles.heading} accessibilityRole="header">
          {t('crypto.sectionOwn')}
        </Text>
        {state.own.length === 0 ? <Text style={styles.hint}>{t('crypto.empty')}</Text> : state.own.map(ownItem)}

        <View style={styles.item}>
          <View style={styles.row}>
            <Chip title={t('crypto.generate')} selected={mode === 'generate'} onPress={() => { setMode('generate'); }} />
            <Chip title={t('crypto.importPgp')} selected={mode === 'pgp'} onPress={() => { setMode('pgp'); }} />
            <Chip title={t('crypto.importSmime')} selected={mode === 'smime'} onPress={() => { setMode('smime'); }} />
          </View>
          {mode === 'generate' ? (
            <>
              <Input label={t('crypto.generateName')} value={name} onChangeText={setName} />
              <Input
                label={t('crypto.generateEmail')}
                value={email}
                keyboardType="email-address"
                autoCapitalize="none"
                onChangeText={setEmail}
              />
            </>
          ) : null}
          {mode === 'pgp' ? (
            <Input label={t('crypto.importPgpText')} value={armored} multiline autoCapitalize="none" onChangeText={setArmored} />
          ) : null}
          {mode === 'smime' ? (
            <>
              <Button
                title={fileName ?? t('crypto.importFile')}
                onPress={() => {
                  guarded(async () => {
                    const [picked] = await pickFiles();
                    if (picked) {
                      setFilePath(picked.path);
                      setFileName(picked.name);
                    }
                  });
                }}
              />
              <Input
                label={t('crypto.importFilePassword')}
                value={filePassword}
                secureTextEntry
                autoCapitalize="none"
                onChangeText={setFilePassword}
              />
            </>
          ) : null}
          <Input
            label={
              mode === 'smime'
                ? t('crypto.importSmimePassphrase')
                : mode === 'pgp'
                  ? t('crypto.importPgpPassphrase')
                  : t('crypto.generatePassphrase')
            }
            hint={t('crypto.generateHint')}
            value={passphrase}
            secureTextEntry
            autoCapitalize="none"
            onChangeText={setPassphrase}
          />
          <Button
            title={mode === 'generate' ? t('crypto.generate') : mode === 'pgp' ? t('crypto.importPgp') : t('crypto.importSmime')}
            variant="primary"
            loading={busy}
            disabled={!ready}
            onPress={() => void make()}
          />
        </View>

        <Chip
          title={t('crypto.autocrypt')}
          selected={state.autocrypt}
          onPress={() => {
            service.setAutocrypt(!state.autocrypt);
          }}
        />
        <Text style={styles.hint}>{t('crypto.autocryptHint')}</Text>

        <Text style={styles.hint} accessibilityLiveRegion="polite">
          {state.unlocked.length > 0 ? t('crypto.unlocked', { count: state.unlocked.length }) : t('crypto.locked')}
        </Text>
        <Button
          title={t('crypto.lock')}
          disabled={state.unlocked.length === 0}
          onPress={() => {
            service.lock();
          }}
        />

        <Text style={styles.heading} accessibilityRole="header">
          {t('crypto.sectionPeers')}
        </Text>
        {state.peers.length === 0 ? <Text style={styles.hint}>{t('crypto.peersEmpty')}</Text> : null}
        {state.peers.map((peer) => (
          <View key={`${peer.email}:${peer.fingerprint}`} style={styles.item}>
            <Text style={styles.title}>
              {peer.email} · {protocolName(translator, peer.protocol)} · {sourceName(peer.source)}
            </Text>
            <Text style={styles.hint} selectable>
              {t('crypto.fingerprint')}: {peer.fingerprint}
            </Text>
            <View style={styles.row}>
              <Chip
                title={t('crypto.markVerified')}
                selected={peer.verified}
                onPress={() => {
                  service.setVerified(peer, !peer.verified);
                }}
              />
              <ConfirmAction
                label={t('crypto.delete')}
                title={t('crypto.deletePeerTitle')}
                target={peer.email}
                confirmLabel={t('crypto.delete')}
                cancelLabel={t('actions.cancel')}
                closeLabel={t('actions.close')}
                variant="danger"
                size="sm"
                onConfirm={() => {
                  service.removePeer(peer);
                }}
              />
            </View>
          </View>
        ))}
        <View style={styles.item}>
          <Input label={t('crypto.importPeerText')} value={peerText} multiline autoCapitalize="none" onChangeText={setPeerText} />
          <Input
            label={t('crypto.generateEmail')}
            value={peerEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            onChangeText={setPeerEmail}
          />
          <Button
            title={t('crypto.importPeer')}
            disabled={peerText.trim() === ''}
            onPress={() => {
              guarded(async () => {
                await service.importPeer(peerText, peerEmail.trim() || undefined);
                setPeerText('');
                setPeerEmail('');
              });
            }}
          />
        </View>
      </ScrollView>
    </Screen>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
