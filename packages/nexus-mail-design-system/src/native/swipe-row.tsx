// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/native/swipe-row.tsx
// Responsibility:   Implements swipe-row.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { type ReactNode, useMemo, useRef } from 'react';
import { Animated, PanResponder, Text, View } from 'react-native';
import { type NativeTheme, useStyles } from './theme.js';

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
 * A list row that follows a horizontal swipe and triggers an action (to the right `start`, to the left `end`).
 * A swipe is a shortcut only: the owner of the row must offer the same actions without a gesture (the message
 * list does it as accessibility actions of the row and as buttons of its selection bar).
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

  return (
    <View style={styles.wrap}>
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

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
