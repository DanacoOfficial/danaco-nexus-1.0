// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/components/screen.tsx
// Responsibility:   Implements screen.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { type NativeTheme, useStyles } from '@nexus-mail/design-system/native-ui';

function createStyles(theme: NativeTheme) {
  return { screen: { flex: 1, backgroundColor: theme.color.canvas } } as const;
}

/** The ground of a screen: the canvas colour of the theme, with room for the notch and the home indicator. */
export function Screen({
  children,
  edges = ['bottom'],
}: {
  children: ReactNode;
  edges?: ('top' | 'bottom')[];
}) {
  const styles = useStyles(createStyles);
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[
        styles.screen,
        {
          paddingTop: edges.includes('top') ? insets.top : 0,
          paddingBottom: edges.includes('bottom') ? insets.bottom : 0,
        },
      ]}
    >
      {children}
    </View>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
