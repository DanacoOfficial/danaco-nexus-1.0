// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/components/states.tsx
// Responsibility:   Implements states.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { Text, View } from 'react-native';
import {
  Button,
  EmptyState,
  type NativeTheme,
  SkeletonList,
  useStyles,
} from '@nexus-mail/design-system/native-ui';
import type { HumanError } from '@nexus-mail/client-core';
import { useUi } from '../runtime/ui-context';
import { signOut } from '../runtime/auth';

function createStyles(theme: NativeTheme) {
  return {
    banner: {
      paddingHorizontal: theme.space[4],
      paddingVertical: theme.space[2],
      backgroundColor: theme.color.warningSubtle,
    },
    bannerText: { color: theme.color.textWarning, fontFamily: theme.fontFamily, fontSize: theme.fontSize.sm },
    fill: { flex: 1 },
  } as const;
}

export function LoadingState() {
  const { translator } = useUi();
  return <SkeletonList label={translator.t('states.loading')} />;
}

/** An error in words a person can act on, with the way out: try again, or sign in again. */
export function FailureState({ error, onRetry }: { error: HumanError; onRetry?: () => void }) {
  const { translator } = useUi();
  const t = translator.t;
  return (
    <EmptyState
      title={t(error.key, error.params)}
      action={
        error.signIn ? (
          <Button title={t('signin.action')} variant="primary" onPress={() => void signOut()} />
        ) : error.retry && onRetry ? (
          <Button title={t('actions.retry')} onPress={onRetry} />
        ) : undefined
      }
    />
  );
}

export function OfflineBanner() {
  const styles = useStyles(createStyles);
  const { translator } = useUi();
  return (
    <View style={styles.banner} accessibilityRole="alert" accessibilityLiveRegion="polite">
      <Text style={styles.bannerText}>{translator.t('app.offlineBanner')}</Text>
    </View>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
