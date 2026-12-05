// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/app/(tabs)/_layout.tsx
// Responsibility:   Implements _layout.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { Tabs } from 'expo-router';
import { useAccount } from '../../runtime/account-provider';
import { useUi } from '../../runtime/ui-context';

export default function TabsLayout() {
  const { translator, theme } = useUi();
  const { unread } = useAccount();
  const t = translator.t;
  const { color, fontFamily, fontSize } = theme;
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: color.surface },
        headerTitleStyle: { color: color.text, fontFamily },
        tabBarStyle: { backgroundColor: color.surface, borderTopColor: color.border },
        tabBarActiveTintColor: color.textAccent,
        tabBarInactiveTintColor: color.textSecondary,
        tabBarLabelStyle: { fontFamily, fontSize: fontSize.xs },
        // A label under every tab; the text is the icon, so nothing depends on a symbol being understood.
        tabBarIconStyle: { display: 'none' },
        tabBarItemStyle: { minHeight: theme.control.lg, justifyContent: 'center' },
      }}
    >
      <Tabs.Screen
        name="mail"
        options={{
          title: t('modules.mail'),
          headerShown: false,
          ...(unread > 0 ? { tabBarBadge: unread > 99 ? '99+' : unread } : {}),
          tabBarAccessibilityLabel:
            unread > 0
              ? `${t('modules.mail')}, ${t('mail.unreadCount', { count: unread })}`
              : t('modules.mail'),
        }}
      />
      <Tabs.Screen name="unified" options={{ title: t('unified.title') }} />
      <Tabs.Screen name="calendar" options={{ title: t('modules.calendar') }} />
      <Tabs.Screen name="tasks" options={{ title: t('modules.tasks') }} />
      <Tabs.Screen name="contacts" options={{ title: t('modules.contacts') }} />
      <Tabs.Screen name="notes" options={{ title: t('modules.notes') }} />
    </Tabs>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
