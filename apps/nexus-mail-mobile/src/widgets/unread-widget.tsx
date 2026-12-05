// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-mobile/src/widgets/unread-widget.tsx
// Responsibility:   Implements unread-widget.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { FlexWidget, TextWidget } from 'react-native-android-widget';
import { themes } from '@nexus-mail/design-system/native';
import { COMPOSE_LINK, INBOX_LINK, type WidgetState } from './widget-state';

const light = themes.light;
const color = (token: keyof typeof light) => String(light[token]) as `#${string}`;

/** The home-screen widget: the number of unread messages and a way to write. It never shows message content. */
export function UnreadWidget({ state }: { state: WidgetState }) {
  return (
    <FlexWidget
      style={{
        height: 'match_parent',
        width: 'match_parent',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: 16,
        borderRadius: 24,
        backgroundColor: color('theme.bg.surface'),
      }}
      clickAction="OPEN_URI"
      clickActionData={{ uri: INBOX_LINK }}
      accessibilityLabel={`${state.labels.unread}: ${String(state.unread)}`}
    >
      <TextWidget text={state.labels.unread} style={{ fontSize: 14, color: color('theme.text.secondary') }} />
      <TextWidget
        text={String(state.unread)}
        style={{ fontSize: 40, fontWeight: '700', color: color('theme.text.primary') }}
      />
      <FlexWidget
        style={{
          paddingHorizontal: 16,
          paddingVertical: 10,
          borderRadius: 12,
          backgroundColor: color('theme.accent.fill'),
        }}
        clickAction="OPEN_URI"
        clickActionData={{ uri: COMPOSE_LINK }}
        accessibilityLabel={state.labels.compose}
      >
        <TextWidget
          text={state.labels.compose}
          style={{ fontSize: 14, color: color('theme.accent.onFill') }}
        />
      </FlexWidget>
    </FlexWidget>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
