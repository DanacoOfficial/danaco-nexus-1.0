import { useState } from 'react';
import { Text, View } from 'react-native';
import { Button, type NativeTheme, useStyles } from '@nexus-mail/design-system/native-ui';
import { describeError } from '@nexus-mail/client-core';
import { Screen } from '../components/screen';
import { auth, signIn } from '../runtime/auth';
import { useUi } from '../runtime/ui-context';

function createStyles(theme: NativeTheme) {
  const { color, space, fontSize, fontWeight } = theme;
  return {
    body: { flex: 1, justifyContent: 'center', gap: space[4], padding: space[6] },
    title: {
      color: color.text,
      fontFamily: theme.fontFamily,
      fontSize: fontSize['2xl'],
      fontWeight: fontWeight.bold,
    },
    text: { color: color.textSecondary, fontFamily: theme.fontFamily, fontSize: fontSize.md },
    problem: { color: color.textDanger, fontFamily: theme.fontFamily, fontSize: fontSize.md },
  } as const;
}

export default function SignInScreen() {
  const styles = useStyles(createStyles);
  const { translator } = useUi();
  const t = translator.t;
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<unknown>(null);
  const problem = failure === null ? null : describeError(failure);

  const start = async (register = false) => {
    setBusy(true);
    setFailure(null);
    try {
      await signIn({ register });
    } catch (error) {
      auth.cancel();
      setFailure(error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen edges={['top', 'bottom']}>
      <View style={styles.body}>
        <Text style={styles.title} accessibilityRole="header">
          {t('signin.title')}
        </Text>
        <Text style={styles.text}>{t('signin.description')}</Text>
        {problem ? (
          <Text style={styles.problem} accessibilityRole="alert">
            {t(problem.key, problem.params)}
          </Text>
        ) : null}
        <Button
          title={t('signin.action')}
          variant="primary"
          size="lg"
          loading={busy}
          onPress={() => void start()}
        />
        <Button title={t('signin.register')} size="lg" disabled={busy} onPress={() => void start(true)} />
        <Text style={styles.text}>{t('signin.registerHint')}</Text>
      </View>
    </Screen>
  );
}
