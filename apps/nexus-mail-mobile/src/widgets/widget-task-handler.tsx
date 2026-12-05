// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/widgets/widget-task-handler.tsx
// Responsibility:   Implements widget-task-handler.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import Storage from 'expo-sqlite/kv-store';
import type { WidgetTaskHandlerProps } from 'react-native-android-widget';
import { UnreadWidget } from './unread-widget';
import { readWidgetState } from './widget-state';

const EMPTY = { unread: 0, labels: { unread: 'Nexus Mail', compose: '+' } };

/** Draws the widget whenever Android asks (added, resized, periodic update) from the state the app saved. */
export async function widgetTaskHandler(props: WidgetTaskHandlerProps): Promise<void> {
  if (props.widgetAction === 'WIDGET_DELETED') return;
  props.renderWidget(
    <UnreadWidget
      state={readWidgetState(
        {
          getItem: (key) => Storage.getItemSync(key),
          setItem: (key, value) => {
            Storage.setItemSync(key, value);
          },
        },
        EMPTY,
      )}
    />,
  );
  await Promise.resolve();
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
