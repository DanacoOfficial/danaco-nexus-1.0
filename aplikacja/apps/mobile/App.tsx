import {
  exchangeCodeAsync,
  makeRedirectUri,
  refreshAsync,
  revokeAsync,
  TokenTypeHint,
  useAuthRequest,
  useAutoDiscovery,
  type DiscoveryDocument,
} from 'expo-auth-session';
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { StatusBar } from 'expo-status-bar';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useColorScheme,
  View,
} from 'react-native';
import { type Outgoing, send, type SendResult } from './src/compose';
import { mobileConfig } from './src/config';
import type { MailApi } from '@nexus-mail/jmap-client';
import { inbox, type InboxRow, openMail } from './src/inbox';
import { MailTokens, NoMailboxError } from './src/mail-token';
import { openMessage, type OpenedMessage } from './src/reader';
import { expiresAt, Session } from './src/session';
import { palette } from './src/theme';

WebBrowser.maybeCompleteAuthSession();

const NO_MAILBOX = 'Nie masz jeszcze skrzynki. Załóż ją w Nexus Mail w przeglądarce.';

// Expo inlines only literal `process.env.EXPO_PUBLIC_*` reads; the whole object is empty in a build.
const config = mobileConfig({
  EXPO_PUBLIC_NEXUS_URL: process.env.EXPO_PUBLIC_NEXUS_URL as string | undefined,
  EXPO_PUBLIC_NEXUS_ISSUER: process.env.EXPO_PUBLIC_NEXUS_ISSUER as string | undefined,
  EXPO_PUBLIC_NEXUS_MAIL_TOKEN_URL: process.env.EXPO_PUBLIC_NEXUS_MAIL_TOKEN_URL as string | undefined,
});
const redirectUri = makeRedirectUri({ scheme: 'pl.danaco-core.nexus-mail', path: 'callback' });

function session(discovery: DiscoveryDocument | null): Session {
  return new Session(SecureStore, async (refreshToken) => {
    if (!discovery) throw new Error('issuer unavailable');
    const response = await refreshAsync({ clientId: config.clientId, refreshToken }, discovery);
    return {
      accessToken: response.accessToken,
      refreshToken: response.refreshToken,
      expiresAt: expiresAt(response.issuedAt * 1000, response.expiresIn),
    };
  });
}

export default function App() {
  const dark = useColorScheme() === 'dark';
  const colors = palette(dark ? 'dark' : 'light');
  const discovery = useAutoDiscovery(config.issuer);
  const tokens = useMemo(() => session(discovery), [discovery]);
  const mailTokens = useMemo(
    () => new MailTokens(config.mailTokenUrl, (force) => tokens.accessToken(force)),
    [tokens],
  );
  // Nexus Home requires a nonce on every authorization request (umowa kont); expo-auth-session sends none.
  const nonce = useMemo(() => Crypto.randomUUID(), []);
  const [request, result, prompt] = useAuthRequest(
    {
      clientId: config.clientId,
      redirectUri,
      scopes: config.scopes,
      usePKCE: true,
      extraParams: { nonce },
    },
    discovery,
  );
  const [rows, setRows] = useState<InboxRow[] | null>(null);
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [mail, setMail] = useState<MailApi | null>(null);
  const [opened, setOpened] = useState<OpenedMessage | null>(null);
  const [draft, setDraft] = useState<Outgoing | null>(null);
  const [sending, setSending] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setFailure(null);
    try {
      const token = await tokens.accessToken();
      setSignedIn(token !== null);
      if (token) {
        const api = await openMail(config.sessionUrl, (force) => mailTokens.token(force));
        setMail(api);
        setRows(await inbox(api));
      }
    } catch (error) {
      setFailure(
        error instanceof NoMailboxError ? NO_MAILBOX : error instanceof Error ? error.message : String(error),
      );
    } finally {
      setLoading(false);
    }
  }, [tokens, mailTokens]);

  // Before the issuer is discovered an expired token cannot be refreshed, and a failed refresh signs
  // the user out: the first load waits for discovery.
  useEffect(() => {
    if (discovery) void load();
  }, [load, discovery]);

  // The authorization code comes back through the private-use redirect; exchange it with the verifier.
  useEffect(() => {
    if (result?.type !== 'success' || !discovery || !request?.codeVerifier) return;
    exchangeCodeAsync(
      {
        clientId: config.clientId,
        code: result.params.code ?? '',
        redirectUri,
        extraParams: { code_verifier: request.codeVerifier },
      },
      discovery,
    )
      .then((response) =>
        tokens.save({
          accessToken: response.accessToken,
          refreshToken: response.refreshToken,
          expiresAt: expiresAt(response.issuedAt * 1000, response.expiresIn),
        }),
      )
      .then(load)
      .catch((error: unknown) => {
        setFailure(error instanceof Error ? error.message : String(error));
      });
  }, [result, discovery, request, tokens, load]);

  const open = (id: string) => {
    if (!mail) return;
    openMessage(mail, id)
      .then((message) => {
        setOpened(message);
        setRows(
          (current) => current?.map((row) => (row.id === id ? { ...row, unread: false } : row)) ?? null,
        );
      })
      .catch((error: unknown) => {
        setFailure(error instanceof Error ? error.message : String(error));
      });
  };

  const submit = () => {
    if (!mail || !draft) return;
    setSending(true);
    send(mail, draft)
      .then((outcome) => {
        if (outcome.sent) setDraft(null);
        else setFailure(SEND_FAILURES[outcome.reason]);
      })
      .catch((error: unknown) => {
        setFailure(error instanceof Error ? error.message : String(error));
      })
      .finally(() => {
        setSending(false);
      });
  };

  const signOut = () => {
    mailTokens.forget();
    const revoke = discovery
      ? (token: string) =>
          revokeAsync(
            { clientId: config.clientId, token, tokenTypeHint: TokenTypeHint.RefreshToken },
            discovery,
          )
      : undefined;
    void tokens.signOut(revoke).then(() => {
      setRows(null);
      setSignedIn(false);
    });
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.text }]}>Odebrane</Text>
        {signedIn ? (
          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setDraft({ to: '', subject: '', text: '' });
              }}
            >
              <Text style={{ color: colors.accent }}>Napisz</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={signOut}>
              <Text style={{ color: colors.accent }}>Wyloguj</Text>
            </Pressable>
          </View>
        ) : null}
      </View>
      {failure ? <Text style={[styles.failure, { color: colors.danger }]}>{failure}</Text> : null}
      {signedIn === false ? (
        <View style={styles.center}>
          <Pressable
            accessibilityRole="button"
            disabled={!request}
            onPress={() => void prompt()}
            style={[styles.button, { backgroundColor: colors.accent }]}
          >
            <Text style={[styles.buttonText, { color: colors.onAccent }]}>Zaloguj się kontem Nexus</Text>
          </Pressable>
        </View>
      ) : draft ? (
        <ScrollView contentContainerStyle={styles.reader} keyboardShouldPersistTaps="handled">
          <TextInput
            accessibilityLabel="Do"
            autoCapitalize="none"
            keyboardType="email-address"
            placeholder="Do"
            placeholderTextColor={colors.muted}
            value={draft.to}
            onChangeText={(to) => {
              setDraft({ ...draft, to });
            }}
            style={[styles.input, { color: colors.text, borderColor: colors.border }]}
          />
          <TextInput
            accessibilityLabel="Temat"
            placeholder="Temat"
            placeholderTextColor={colors.muted}
            value={draft.subject}
            onChangeText={(subject) => {
              setDraft({ ...draft, subject });
            }}
            style={[styles.input, { color: colors.text, borderColor: colors.border }]}
          />
          <TextInput
            accessibilityLabel="Treść"
            multiline
            placeholder="Treść"
            placeholderTextColor={colors.muted}
            value={draft.text}
            onChangeText={(text) => {
              setDraft({ ...draft, text });
            }}
            style={[styles.input, styles.message, { color: colors.text, borderColor: colors.border }]}
          />
          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              disabled={sending}
              onPress={submit}
              style={[styles.button, { backgroundColor: colors.accent }]}
            >
              <Text style={[styles.buttonText, { color: colors.onAccent }]}>
                {sending ? 'Wysyłanie…' : 'Wyślij'}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setDraft(null);
              }}
              style={styles.button}
            >
              <Text style={{ color: colors.accent }}>Anuluj</Text>
            </Pressable>
          </View>
        </ScrollView>
      ) : opened ? (
        <ScrollView contentContainerStyle={styles.reader}>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setOpened(null);
            }}
          >
            <Text style={{ color: colors.accent }}>‹ Odebrane</Text>
          </Pressable>
          <Text style={[styles.subject, { color: colors.text }]}>{opened.subject}</Text>
          <Text style={{ color: colors.muted }}>Od: {opened.from}</Text>
          <Text style={{ color: colors.muted }}>Do: {opened.to}</Text>
          <Text selectable style={[styles.body, { color: colors.text }]}>
            {opened.text}
          </Text>
        </ScrollView>
      ) : rows === null ? (
        <ActivityIndicator style={styles.center} />
      ) : (
        <FlatList
          data={rows}
          keyExtractor={(row) => row.id}
          refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void load()} />}
          ListEmptyComponent={<Text style={[styles.empty, { color: colors.muted }]}>Brak wiadomości</Text>}
          renderItem={({ item }) => (
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                open(item.id);
              }}
              style={[styles.row, { borderColor: colors.border }]}
            >
              <Text
                numberOfLines={1}
                style={[styles.from, { color: colors.text, fontWeight: item.unread ? '700' : '400' }]}
              >
                {item.from}
              </Text>
              <Text numberOfLines={1} style={{ color: colors.text }}>
                {item.subject}
              </Text>
              <Text numberOfLines={1} style={{ color: colors.muted }}>
                {item.preview}
              </Text>
            </Pressable>
          )}
        />
      )}
    </View>
  );
}

const SEND_FAILURES: Record<Extract<SendResult, { sent: false }>['reason'], string> = {
  'no-recipient': 'Podaj poprawny adres odbiorcy.',
  'no-identity': 'Konto nie ma tożsamości nadawcy.',
  'no-mailbox': 'Brak folderów Szkice i Wysłane.',
};

const styles = StyleSheet.create({
  screen: { flex: 1, paddingTop: 48 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  title: { fontSize: 24, fontWeight: '700' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  button: { paddingHorizontal: 20, paddingVertical: 12, borderRadius: 8 },
  buttonText: { fontWeight: '600' },
  failure: { paddingHorizontal: 16, paddingBottom: 8 },
  empty: { textAlign: 'center', padding: 24 },
  row: { paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  from: { fontSize: 15 },
  reader: { padding: 16, gap: 6 },
  actions: { flexDirection: 'row', gap: 16, alignItems: 'center' },
  input: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
  },
  message: { minHeight: 180, textAlignVertical: 'top' },
  subject: { fontSize: 20, fontWeight: '700', marginTop: 8 },
  body: { fontSize: 15, lineHeight: 22, marginTop: 12 },
});
