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
