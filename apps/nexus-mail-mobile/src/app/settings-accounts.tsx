// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/app/settings-accounts.tsx
// Responsibility:   Implements settings-accounts.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useState } from 'react';
import { Linking, ScrollView, Text, View } from 'react-native';
import {
  Button,
  ConfirmAction,
  Input,
  type NativeTheme,
  Select,
  useStyles,
} from '@nexus-mail/design-system/native-ui';
import {
  type ClientMessageKey,
  describeError,
  type ExternalAccount,
  type PasswordAccountInput,
  type ServerEndpoint,
} from '@nexus-mail/client-core';
import { useLoad } from '@nexus-mail/client-core/react';
import { Screen } from '../components/screen';
import { FailureState, LoadingState } from '../components/states';
import { useAccount } from '../runtime/account-provider';
import { useUi } from '../runtime/ui-context';

function createStyles(theme: NativeTheme) {
  const { color, space, fontSize } = theme;
  return {
    body: { gap: space[3], padding: space[4] },
    hint: { color: color.textSecondary, fontFamily: theme.fontFamily, fontSize: fontSize.sm },
    item: {
      gap: space[2],
      padding: space[3],
      borderWidth: 1,
      borderColor: color.border,
      borderRadius: theme.radius.md,
      backgroundColor: color.surface,
    },
    row: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
    status: { color: color.text, fontFamily: theme.fontFamily },
  } as const;
}

interface Draft {
  kind: 'imap' | 'ews';
  email: string;
  displayName: string;
  username: string;
  password: string;
  imap: ServerEndpoint;
  smtp: ServerEndpoint;
  url: string;
}

const BLANK: Draft = {
  kind: 'imap',
  email: '',
  displayName: '',
  username: '',
  password: '',
  imap: { host: '', port: 993, security: 'tls' },
  smtp: { host: '', port: 465, security: 'tls' },
  url: '',
};

/** Accounts at other providers: the list, and a wizard that finds the settings and saves the account on the server. */
export default function ExternalAccountsScreen() {
  const styles = useStyles(createStyles);
  const { externalAccounts } = useAccount();
  const { translator } = useUi();
  const t = translator.t;
  const list = useLoad(async () => {
    const [capabilities, accounts] = await Promise.all([
      externalAccounts.capabilities(),
      externalAccounts.list(),
    ]);
    return { capabilities, accounts };
  }, [externalAccounts]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [renewing, setRenewing] = useState<{ account: ExternalAccount; password: string } | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const fail = (error: unknown) => {
    const human = describeError(error);
    setStatus(t(human.key, human.params));
  };

  const discover = async () => {
    if (!draft) return;
    setBusy(true);
    setStatus(t('external.discovering'));
    try {
      const found = (await externalAccounts.discover(draft.email)).find((setup) => setup.kind === 'imap');
      if (found?.imap && found.smtp) {
        setDraft({
          ...draft,
          username: found.usernameIsAddress ? draft.email : draft.username,
          imap: found.imap,
          smtp: found.smtp,
        });
        setStatus(found.confidence === 'guess' ? t('external.guess') : t('external.known'));
      } else setStatus(null);
    } catch (error) {
      fail(error);
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    if (!draft) return;
    setBusy(true);
    try {
      const input: PasswordAccountInput = {
        kind: draft.kind,
        email: draft.email,
        username: draft.username || draft.email,
        password: draft.password,
        ...(draft.displayName ? { displayName: draft.displayName } : {}),
        ...(draft.kind === 'imap' ? { imap: draft.imap, smtp: draft.smtp } : { url: draft.url }),
      };
      await externalAccounts.addWithPassword(input);
      setDraft(null);
      setStatus(t('external.saved'));
      list.reload();
    } catch (error) {
      fail(error);
    } finally {
      setBusy(false);
    }
  };

  const oauth = async (provider: 'google' | 'microsoft') => {
    try {
      await Linking.openURL(await externalAccounts.startOAuth(provider, draft?.email || undefined));
      setStatus(t('external.oauthStarted'));
    } catch (error) {
      fail(error);
    }
  };

  if (list.status === 'loading')
    return (
      <Screen>
        <LoadingState />
      </Screen>
    );
  if (list.status === 'failed')
    return (
      <Screen>
        <FailureState error={list.error} onRetry={list.reload} />
      </Screen>
    );
  const { capabilities, accounts } = list.data;
  if (!capabilities.enabled)
    return (
      <Screen>
        <Text style={styles.body}>{t('external.disabled')}</Text>
      </Screen>
    );

  const endpoint = (key: 'imap' | 'smtp', title: string, portLabel: string) =>
    draft ? (
      <View style={styles.item}>
        <Input
          label={title}
          value={draft[key].host}
          autoCapitalize="none"
          onChangeText={(host) => {
            setDraft({ ...draft, [key]: { ...draft[key], host } });
          }}
        />
        <Input
          label={portLabel}
          value={String(draft[key].port)}
          keyboardType="numeric"
          onChangeText={(port) => {
            setDraft({ ...draft, [key]: { ...draft[key], port: Number(port) || 0 } });
          }}
        />
        <Select
          label={t('external.security')}
          value={draft[key].security}
          closeLabel={t('actions.close')}
          options={[
            { value: 'tls', label: t('external.security.tls') },
            { value: 'starttls', label: t('external.security.starttls') },
          ]}
          onChange={(security) => {
            setDraft({
              ...draft,
              [key]: { ...draft[key], security: security as ServerEndpoint['security'] },
            });
          }}
        />
      </View>
    ) : null;

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.body}>
        <Text style={styles.hint}>{t('external.intro')}</Text>
        {accounts.length === 0 ? <Text style={styles.hint}>{t('external.none')}</Text> : null}
        {accounts.map((account) => (
          <View key={account.id} style={styles.item}>
            <Text style={styles.status}>
              {account.displayName} ({account.email})
            </Text>
            <Text style={styles.hint}>
              {t(`external.kind.${account.kind}` as ClientMessageKey)} ·{' '}
              {t(`external.status.${account.status}` as ClientMessageKey)}
            </Text>
            <View style={styles.row}>
              {account.kind === 'imap' || account.kind === 'ews' ? (
                <Button
                  title={t('external.updatePassword')}
                  size="sm"
                  onPress={() => {
                    setRenewing({ account, password: '' });
                  }}
                />
              ) : null}
              <ConfirmAction
                label={t('external.remove')}
                accessibilityLabel={`${t('external.remove')} ${account.email}`}
                title={t('confirm.removeAccountTitle')}
                description={t('confirm.irreversible')}
                target={account.email}
                confirmLabel={t('external.remove')}
                cancelLabel={t('actions.cancel')}
                closeLabel={t('actions.close')}
                size="sm"
                variant="danger"
                onConfirm={() =>
                  externalAccounts.remove(account.id).then(() => {
                    setStatus(t('external.removed'));
                    list.reload();
                  }, fail)
                }
              />
            </View>
          </View>
        ))}
        {renewing ? (
          <View style={styles.item}>
            <Input
              label={t('external.newPassword')}
              value={renewing.password}
              secureTextEntry
              autoCapitalize="none"
              onChangeText={(password) => {
                setRenewing({ ...renewing, password });
              }}
            />
            <Button
              title={t('actions.save')}
              variant="primary"
              disabled={renewing.password === ''}
              onPress={() => {
                void externalAccounts.updatePassword(renewing.account.id, renewing.password).then(() => {
                  setRenewing(null);
                  list.reload();
                }, fail);
              }}
            />
          </View>
        ) : null}
        <View style={styles.row}>
          <Button
            title={t('external.add')}
            disabled={accounts.length >= capabilities.maxAccounts}
            onPress={() => {
              setDraft(BLANK);
              setStatus(null);
            }}
          />
          <Button title={t('external.refresh')} variant="ghost" onPress={list.reload} />
          {capabilities.providers.gmail ? (
            <Button title={t('external.google')} onPress={() => void oauth('google')} />
          ) : null}
          {capabilities.providers.microsoft ? (
            <Button title={t('external.microsoft')} onPress={() => void oauth('microsoft')} />
          ) : null}
        </View>
        {accounts.length >= capabilities.maxAccounts ? (
          <Text style={styles.hint}>{t('external.limit', { count: capabilities.maxAccounts })}</Text>
        ) : null}
        {draft ? (
          <View style={styles.item}>
            <Select
              label={t('external.kind')}
              value={draft.kind}
              closeLabel={t('actions.close')}
              options={[
                { value: 'imap', label: t('external.kind.imap') },
                ...(capabilities.providers.ews ? [{ value: 'ews', label: t('external.kind.ews') }] : []),
              ]}
              onChange={(kind) => {
                setDraft({ ...draft, kind: kind as Draft['kind'] });
              }}
            />
            <Input
              label={t('external.email')}
              value={draft.email}
              keyboardType="email-address"
              autoCapitalize="none"
              onChangeText={(email) => {
                setDraft({ ...draft, email });
              }}
            />
            <Button
              title={t('external.discover')}
              disabled={busy || draft.email === ''}
              onPress={() => void discover()}
            />
            <Input
              label={t('external.displayName')}
              value={draft.displayName}
              onChangeText={(displayName) => {
                setDraft({ ...draft, displayName });
              }}
            />
            <Input
              label={t('external.username')}
              value={draft.username}
              autoCapitalize="none"
              onChangeText={(username) => {
                setDraft({ ...draft, username });
              }}
            />
            <Input
              label={t('external.password')}
              value={draft.password}
              secureTextEntry
              autoCapitalize="none"
              onChangeText={(password) => {
                setDraft({ ...draft, password });
              }}
            />
            {draft.kind === 'imap' ? (
              <>
                {endpoint('imap', t('external.imapHost'), t('external.imapPort'))}
                {endpoint('smtp', t('external.smtpHost'), t('external.smtpPort'))}
              </>
            ) : (
              <Input
                label={t('external.ewsUrl')}
                value={draft.url}
                autoCapitalize="none"
                onChangeText={(url) => {
                  setDraft({ ...draft, url });
                }}
              />
            )}
            <View style={styles.row}>
              <Button
                title={t('actions.save')}
                variant="primary"
                disabled={busy || draft.email === '' || draft.password === ''}
                onPress={() => void save()}
              />
              <Button
                title={t('actions.cancel')}
                variant="ghost"
                onPress={() => {
                  setDraft(null);
                }}
              />
            </View>
          </View>
        ) : null}
        <Text style={styles.status} accessibilityLiveRegion="polite">
          {status}
        </Text>
      </ScrollView>
    </Screen>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
