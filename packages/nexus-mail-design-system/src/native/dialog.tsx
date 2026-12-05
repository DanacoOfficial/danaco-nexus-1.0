// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/native/dialog.tsx
// Responsibility:   Implements dialog.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type { ReactNode } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { type NativeTheme, useStyles } from './theme.js';

export interface DialogProps {
  visible: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  /** Accessible name of the close button and of the backdrop. */
  closeLabel: string;
  children: ReactNode;
  footer?: ReactNode;
  /** `center` is a dialog, `bottom` a sheet attached to the lower edge. */
  placement?: 'center' | 'bottom';
  /** Closes on a tap outside the panel; turn off for forms that would lose input. */
  dismissOnBackdrop?: boolean;
}

function createStyles(theme: NativeTheme) {
  const { color, space, radius, fontSize, fontWeight } = theme;
  return {
    backdrop: { flex: 1, padding: space[4], backgroundColor: color.scrim },
    center: { justifyContent: 'center' },
    bottom: { justifyContent: 'flex-end', padding: 0 },
    panel: {
      maxHeight: '90%',
      borderWidth: 1,
      borderColor: color.border,
      borderRadius: radius.lg,
      backgroundColor: color.raised,
    },
    sheet: {
      borderBottomLeftRadius: 0,
      borderBottomRightRadius: 0,
      borderTopLeftRadius: radius.xl,
      borderTopRightRadius: radius.xl,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingLeft: space[6],
      paddingRight: space[2],
      paddingTop: space[3],
    },
    title: {
      flex: 1,
      color: color.text,
      fontFamily: theme.fontFamily,
      fontSize: fontSize.xl,
      fontWeight: fontWeight.bold,
    },
    close: {
      alignItems: 'center',
      justifyContent: 'center',
      width: theme.control.lg,
      height: theme.control.lg,
    },
    closeText: { color: color.textSecondary, fontSize: fontSize['2xl'] },
    description: {
      paddingHorizontal: space[6],
      color: color.textSecondary,
      fontFamily: theme.fontFamily,
      fontSize: fontSize.md,
    },
    body: { paddingHorizontal: space[6], paddingVertical: space[4] },
    footer: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'flex-end',
      gap: space[2],
      padding: space[4],
      borderTopWidth: 1,
      borderTopColor: color.border,
    },
  } as const;
}

/** Modal dialog or bottom sheet. The platform traps focus; the Android back button calls `onClose`. */
export function Dialog({
  visible,
  onClose,
  title,
  description,
  closeLabel,
  children,
  footer,
  placement = 'center',
  dismissOnBackdrop = true,
}: DialogProps) {
  const styles = useStyles(createStyles);
  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={onClose}
      accessibilityViewIsModal
    >
      <View style={[styles.backdrop, placement === 'bottom' ? styles.bottom : styles.center]}>
        {dismissOnBackdrop ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={closeLabel}
            onPress={onClose}
            style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }}
          />
        ) : null}
        <View style={[styles.panel, placement === 'bottom' && styles.sheet]} accessibilityViewIsModal>
          <View style={styles.header}>
            <Text style={styles.title} accessibilityRole="header">
              {title}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={closeLabel}
              onPress={onClose}
              style={styles.close}
            >
              <Text style={styles.closeText}>×</Text>
            </Pressable>
          </View>
          {description ? <Text style={styles.description}>{description}</Text> : null}
          <ScrollView style={styles.body}>{children}</ScrollView>
          {footer ? <View style={styles.footer}>{footer}</View> : null}
        </View>
      </View>
    </Modal>
  );
}

export type SheetProps = Omit<DialogProps, 'placement'>;

export function Sheet(props: SheetProps) {
  return <Dialog {...props} placement="bottom" />;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
