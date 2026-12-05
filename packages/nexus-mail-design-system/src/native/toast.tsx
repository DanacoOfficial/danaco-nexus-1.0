// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/native/toast.tsx
// Responsibility:   Implements toast.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { AccessibilityInfo, Pressable, Text, View } from 'react-native';
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { type NativeTheme, useStyles } from './theme.js';

export type ToastTone = 'info' | 'success' | 'warning' | 'danger';

export interface ToastOptions {
  title: string;
  description?: string;
  tone?: ToastTone;
  action?: { label: string; onAction: () => void };
  /** Milliseconds before the toast closes itself; null keeps it until dismissed. */
  durationMs?: number | null;
}

interface ToastEntry extends ToastOptions {
  id: number;
}

export interface ToastApi {
  show: (options: ToastOptions) => number;
  dismiss: (id: number) => void;
}

const ToastContext = createContext<ToastApi | null>(null);

export function useToast(): ToastApi {
  const api = useContext(ToastContext);
  if (!api) throw new Error('useToast must be used inside <ToastProvider>');
  return api;
}

export function defaultToastDuration(options: ToastOptions): number {
  if (options.action) return 10_000;
  return options.tone === 'danger' ? 10_000 : 6_000;
}

function createStyles(theme: NativeTheme) {
  const { color, space, radius, fontSize, fontWeight } = theme;
  return {
    region: { position: 'absolute', right: space[4], bottom: space[4], left: space[4], gap: space[2] },
    toast: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: space[3],
      padding: space[3],
      borderWidth: 1,
      borderLeftWidth: 4,
      borderColor: color.border,
      borderRadius: radius.md,
      backgroundColor: color.raised,
    },
    info: { borderLeftColor: color.accent },
    success: { borderColor: color.textSuccess, backgroundColor: color.successSubtle },
    warning: { borderColor: color.textWarning, backgroundColor: color.warningSubtle },
    danger: { borderColor: color.textDanger, backgroundColor: color.dangerSubtle },
    text: { flex: 1, gap: 2 },
    title: {
      color: color.text,
      fontFamily: theme.fontFamily,
      fontSize: fontSize.md,
      fontWeight: fontWeight.semibold,
    },
    description: { color: color.text, fontFamily: theme.fontFamily, fontSize: fontSize.sm },
    action: { justifyContent: 'center', minHeight: theme.control.lg, paddingHorizontal: space[2] },
    actionText: {
      color: color.text,
      fontFamily: theme.fontFamily,
      fontSize: fontSize.sm,
      fontWeight: fontWeight.bold,
      textDecorationLine: 'underline',
    },
    dismiss: {
      alignItems: 'center',
      justifyContent: 'center',
      width: theme.control.lg,
      height: theme.control.lg,
    },
    dismissText: { color: color.text, fontSize: fontSize.xl },
  } as const;
}

interface ToastItemProps {
  entry: ToastEntry;
  dismissLabel: string;
  onDismiss: (id: number) => void;
}

function ToastItem({ entry, dismissLabel, onDismiss }: ToastItemProps) {
  const styles = useStyles(createStyles);
  const tone = entry.tone ?? 'info';
  const duration = entry.durationMs === undefined ? defaultToastDuration(entry) : entry.durationMs;
  const message = entry.description ? `${entry.title}. ${entry.description}` : entry.title;

  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(message);
  }, [message]);

  useEffect(() => {
    if (duration === null) return undefined;
    const timer = setTimeout(() => {
      onDismiss(entry.id);
    }, duration);
    return () => {
      clearTimeout(timer);
    };
  }, [duration, entry.id, onDismiss]);

  return (
    <View
      accessibilityRole={tone === 'danger' ? 'alert' : undefined}
      accessibilityLiveRegion={tone === 'danger' ? 'assertive' : 'polite'}
      style={[styles.toast, styles[tone]]}
    >
      <View style={styles.text}>
        <Text style={styles.title}>{entry.title}</Text>
        {entry.description ? <Text style={styles.description}>{entry.description}</Text> : null}
      </View>
      {entry.action ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            entry.action?.onAction();
            onDismiss(entry.id);
          }}
          style={styles.action}
        >
          <Text style={styles.actionText}>{entry.action.label}</Text>
        </Pressable>
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={dismissLabel}
        onPress={() => {
          onDismiss(entry.id);
        }}
        style={styles.dismiss}
      >
        <Text style={styles.dismissText}>×</Text>
      </Pressable>
    </View>
  );
}

export interface ToastProviderProps {
  children: ReactNode;
  dismissLabel: string;
  limit?: number;
}

/** Hosts the toast area over the children and provides `useToast()`. */
export function ToastProvider({ children, dismissLabel, limit = 3 }: ToastProviderProps) {
  const styles = useStyles(createStyles);
  const [entries, setEntries] = useState<readonly ToastEntry[]>([]);
  const counter = useRef(0);

  const dismiss = useCallback((id: number) => {
    setEntries((current) => current.filter((entry) => entry.id !== id));
  }, []);

  const show = useCallback(
    (options: ToastOptions) => {
      counter.current += 1;
      const id = counter.current;
      setEntries((current) => [...current, { ...options, id }].slice(-limit));
      return id;
    },
    [limit],
  );

  const api = useMemo(() => ({ show, dismiss }), [show, dismiss]);

  return (
    <ToastContext value={api}>
      {children}
      <View style={styles.region} pointerEvents="box-none">
        {entries.map((entry) => (
          <ToastItem key={entry.id} entry={entry} dismissLabel={dismissLabel} onDismiss={dismiss} />
        ))}
      </View>
    </ToastContext>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
