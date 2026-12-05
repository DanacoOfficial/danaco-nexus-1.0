// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/widgets/publish-widget.tsx
// Responsibility:   Implements publish-widget.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import Storage from 'expo-sqlite/kv-store';
import { Platform } from 'react-native';
import {
  ANDROID_WIDGET,
  IOS_APP_GROUP,
  IOS_WIDGET,
  type WidgetState,
  writeWidgetState,
} from './widget-state';

/** Hands the unread count to the home-screen widget of the platform. */
export async function publishWidget(state: WidgetState): Promise<void> {
  writeWidgetState(
    {
      getItem: (key) => Storage.getItemSync(key),
      setItem: (key, value) => {
        Storage.setItemSync(key, value);
      },
    },
    state,
  );
  if (Platform.OS === 'android') {
    const { requestWidgetUpdate } = await import('react-native-android-widget');
    const { UnreadWidget } = await import('./unread-widget');
    await requestWidgetUpdate({
      widgetName: ANDROID_WIDGET,
      renderWidget: () => <UnreadWidget state={state} />,
    });
  } else if (Platform.OS === 'ios') {
    const { ExtensionStorage } = await import('@bacons/apple-targets');
    const shared = new ExtensionStorage(IOS_APP_GROUP);
    shared.set('unread', state.unread);
    shared.set('labelUnread', state.labels.unread);
    shared.set('labelCompose', state.labels.compose);
    ExtensionStorage.reloadWidget(IOS_WIDGET);
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
