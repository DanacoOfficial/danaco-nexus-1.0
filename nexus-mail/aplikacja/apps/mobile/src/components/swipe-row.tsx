import { type ReactNode, useMemo, useRef } from 'react';
import { Animated, PanResponder, Text, View } from 'react-native';
import { type NativeTheme, useStyles } from '@nexus-mail/design-system/native-ui';

export interface SwipeAction {
  label: string;
  tone: 'accent' | 'danger';
  onTrigger: () => void;
}

export interface SwipeRowProps {
  children: ReactNode;
  /** Revealed by a swipe to the right. */
  start?: SwipeAction;
  /** Revealed by a swipe to the left. */
  end?: SwipeAction;
}

/** How far a row must travel to trigger its action, and the most it follows the finger. */
export const SWIPE_TRIGGER = 96;
const SWIPE_LIMIT = 140;

function createStyles(theme: NativeTheme) {
  return {
    wrap: { overflow: 'hidden' },
    background: {
      ...({ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 } as const),
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: theme.space[5],
    },
    label: {
      color: theme.color.onAccent,
      fontFamily: theme.fontFamily,
      fontSize: theme.fontSize.md,
      fontWeight: theme.fontWeight.semibold,
    },
    accent: { backgroundColor: theme.color.accent },
    danger: { backgroundColor: theme.color.textDanger },
    front: { backgroundColor: theme.color.surface },
  } as const;
}

/**
 * A list row with swipe actions (archive to the right, delete to the left). A swipe is a shortcut only:
 * the same actions are offered to screen readers as accessibility actions of the row.
 */
export function SwipeRow({ children, start, end }: SwipeRowProps) {
  const styles = useStyles(createStyles);
  const x = useRef(new Animated.Value(0)).current;
  const actions = useRef({ start, end });
  actions.current = { start, end };

  const responder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_event, gesture) =>
          Math.abs(gesture.dx) > 12 && Math.abs(gesture.dy) < 10,
        onPanResponderMove: (_event, gesture) => {
          const allowed = (gesture.dx > 0 ? actions.current.start : actions.current.end) !== undefined;
          x.setValue(allowed ? Math.max(-SWIPE_LIMIT, Math.min(SWIPE_LIMIT, gesture.dx)) : 0);
        },
        onPanResponderRelease: (_event, gesture) => {
          const action = gesture.dx > 0 ? actions.current.start : actions.current.end;
          if (action && Math.abs(gesture.dx) >= SWIPE_TRIGGER) action.onTrigger();
          Animated.spring(x, { toValue: 0, useNativeDriver: true }).start();
        },
        onPanResponderTerminate: () => {
          Animated.spring(x, { toValue: 0, useNativeDriver: true }).start();
        },
      }),
    [x],
  );

  const accessibilityActions = [start, end].flatMap((action) =>
    action ? [{ name: action.label, label: action.label }] : [],
  );

  return (
    <View
      style={styles.wrap}
      accessibilityActions={accessibilityActions}
      onAccessibilityAction={(event) => {
        const action = [start, end].find((candidate) => candidate?.label === event.nativeEvent.actionName);
        action?.onTrigger();
      }}
    >
      {start ? (
        <View
          style={[styles.background, styles[start.tone], { justifyContent: 'flex-start' }]}
          importantForAccessibility="no-hide-descendants"
        >
          <Text style={styles.label}>{start.label}</Text>
        </View>
      ) : null}
      {end ? (
        <View
          style={[styles.background, styles[end.tone], { justifyContent: 'flex-end' }]}
          importantForAccessibility="no-hide-descendants"
        >
          <Text style={styles.label}>{end.label}</Text>
        </View>
      ) : null}
      <Animated.View style={[styles.front, { transform: [{ translateX: x }] }]} {...responder.panHandlers}>
        {children}
      </Animated.View>
    </View>
  );
}
