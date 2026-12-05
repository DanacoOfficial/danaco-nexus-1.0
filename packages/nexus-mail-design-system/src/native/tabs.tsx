// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/native/tabs.tsx
// Responsibility:   Implements tabs.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { ReactNode } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { type NativeTheme, useStyles } from './theme.js';

export interface TabItem {
  id: string;
  label: string;
  panel: ReactNode;
  disabled?: boolean;
}

export interface TabsProps {
  label: string;
  tabs: readonly TabItem[];
  value: string;
  onChange: (id: string) => void;
}

function createStyles(theme: NativeTheme) {
  const { color, space, fontSize, fontWeight } = theme;
  return {
    list: { borderBottomWidth: 1, borderBottomColor: color.border },
    tab: {
      minHeight: theme.control.lg,
      justifyContent: 'center',
      paddingHorizontal: space[4],
      borderBottomWidth: 2,
      borderBottomColor: 'transparent',
    },
    active: { borderBottomColor: color.accent },
    label: {
      color: color.textSecondary,
      fontFamily: theme.fontFamily,
      fontSize: fontSize.md,
      fontWeight: fontWeight.semibold,
    },
    labelActive: { color: color.textAccent },
    disabled: { opacity: 0.5 },
    panel: { paddingTop: space[3] },
  } as const;
}

/** Horizontally scrolling tab list with the selected panel below it. */
export function Tabs({ label, tabs, value, onChange }: TabsProps) {
  const styles = useStyles(createStyles);
  const selected = tabs.find((tab) => tab.id === value);
  return (
    <View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.list}>
        <View accessibilityRole="tablist" accessibilityLabel={label} style={{ flexDirection: 'row' }}>
          {tabs.map((tab) => {
            const active = tab.id === value;
            return (
              <Pressable
                key={tab.id}
                accessibilityRole="tab"
                accessibilityLabel={tab.label}
                accessibilityState={{ selected: active, disabled: tab.disabled === true }}
                disabled={tab.disabled}
                onPress={() => {
                  onChange(tab.id);
                }}
                style={[styles.tab, active && styles.active, tab.disabled === true && styles.disabled]}
              >
                <Text style={[styles.label, active && styles.labelActive]}>{tab.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
      {selected ? <View style={styles.panel}>{selected.panel}</View> : null}
    </View>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
