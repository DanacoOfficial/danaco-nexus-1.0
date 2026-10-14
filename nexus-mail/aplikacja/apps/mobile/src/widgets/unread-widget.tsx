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
