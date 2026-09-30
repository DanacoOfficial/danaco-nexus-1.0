import {
  exchangeCodeAsync,
  makeRedirectUri,
  refreshAsync,
  useAuthRequest,
  useAutoDiscovery,
  type DiscoveryDocument,
} from 'expo-auth-session';
import * as SecureStore from 'expo-secure-store';
import { StatusBar } from 'expo-status-bar';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, useColorScheme, View } from 'react-native';
import { mobileConfig } from './src/config';
import { inbox, type InboxRow, openMail } from './src/inbox';
import { expiresAt, Session } from './src/session';

WebBrowser.maybeCompleteAuthSession();

const config = mobileConfig(process.env);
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
  const colors = dark ? DARK : LIGHT;
  const discovery = useAutoDiscovery(config.issuer);
  const tokens = useMemo(() => session(discovery), [discovery]);
  const [request, result, prompt] = useAuthRequest(
    {
      clientId: config.clientId,
      redirectUri,
      scopes: config.scopes,
      usePKCE: true,
      extraParams: { resource: config.resource },
    },
    discovery,
  );
  const [rows, setRows] = useState<InboxRow[] | null>(null);
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setFailure(null);
    try {
      const token = await tokens.accessToken();
      setSignedIn(token !== null);
      if (token) setRows(await inbox(await openMail(config.sessionUrl, () => tokens.accessToken())));
    } catch (error) {
      setFailure(error instanceof Error ? error.message : String(error));
    } finally {
      setLoading(false);
    }
  }, [tokens]);

  useEffect(() => {
    void load();
  }, [load]);

  // The authorization code comes back through the private-use redirect; exchange it with the verifier.
  useEffect(() => {
    if (result?.type !== 'success' || !discovery || !request?.codeVerifier) return;
    exchangeCodeAsync(
      {
        clientId: config.clientId,
        code: result.params.code ?? '',
        redirectUri,
        extraParams: { code_verifier: request.codeVerifier, resource: config.resource },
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

  const signOut = () => {
    void tokens.signOut().then(() => {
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
          <Pressable accessibilityRole="button" onPress={signOut}>
            <Text style={{ color: colors.accent }}>Wyloguj</Text>
          </Pressable>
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
            <Text style={styles.buttonText}>Zaloguj się kontem Nexus</Text>
          </Pressable>
        </View>
      ) : rows === null ? (
        <ActivityIndicator style={styles.center} />
      ) : (
        <FlatList
          data={rows}
          keyExtractor={(row) => row.id}
          refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void load()} />}
          ListEmptyComponent={<Text style={[styles.empty, { color: colors.muted }]}>Brak wiadomości</Text>}
          renderItem={({ item }) => (
            <View style={[styles.row, { borderColor: colors.border }]}>
              <Text numberOfLines={1} style={[styles.from, { color: colors.text, fontWeight: item.unread ? '700' : '400' }]}>
                {item.from}
              </Text>
              <Text numberOfLines={1} style={{ color: colors.text }}>
                {item.subject}
              </Text>
              <Text numberOfLines={1} style={{ color: colors.muted }}>
                {item.preview}
              </Text>
            </View>
          )}
        />
      )}
    </View>
  );
}

const LIGHT = { background: '#FFFFFF', text: '#0B1020', muted: '#5A6275', border: '#E3E6EE', accent: '#2F5BFF', danger: '#B42318' };
const DARK = { background: '#0B1020', text: '#F2F4F8', muted: '#A3AABB', border: '#232A3D', accent: '#7A98FF', danger: '#F97066' };

const styles = StyleSheet.create({
  screen: { flex: 1, paddingTop: 48 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 8 },
  title: { fontSize: 24, fontWeight: '700' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  button: { paddingHorizontal: 20, paddingVertical: 12, borderRadius: 8 },
  buttonText: { color: '#FFFFFF', fontWeight: '600' },
  failure: { paddingHorizontal: 16, paddingBottom: 8 },
  empty: { textAlign: 'center', padding: 24 },
  row: { paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  from: { fontSize: 15 },
});
