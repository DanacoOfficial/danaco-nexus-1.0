// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/app/sign-in.tsx
// Responsibility:   Implements sign-in.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useState } from 'react';
import { Image, type ImageSourcePropType, Text, View } from 'react-native';
import { Button, type NativeTheme, useStyles } from '@nexus-mail/design-system/native-ui';
import { describeError } from '@nexus-mail/client-core';
import { Screen } from '../components/screen';
import { auth, signIn } from '../runtime/auth';
import { useUi } from '../runtime/ui-context';

/**
 * The horizontal logo of the mark for the sign-in screen: 48 px high (the book of the mark), shown from the files
 * `assets/brand/logo-horizontal-*` that `pnpm run brand` copies (React Native picks the 1x, 2x or 3x file).
 */
/* eslint-disable @typescript-eslint/no-require-imports */
const LOGO_LIGHT: ImageSourcePropType = require('../../assets/brand/logo-horizontal-light.png') as ImageSourcePropType;
const LOGO_DARK: ImageSourcePropType = require('../../assets/brand/logo-horizontal-dark.png') as ImageSourcePropType;
/* eslint-enable @typescript-eslint/no-require-imports */

function createStyles(theme: NativeTheme) {
  const { color, space, fontSize, fontWeight } = theme;
  return {
    body: { flex: 1, justifyContent: 'center', gap: space[4], padding: space[6] },
    logo: { width: 248, height: 48, resizeMode: 'contain', alignSelf: 'flex-start' },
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
  const { translator, themeName } = useUi();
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
        <Image
          source={themeName === 'light' ? LOGO_LIGHT : LOGO_DARK}
          style={styles.logo}
          accessibilityIgnoresInvertColors
          accessible={false}
        />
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

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
