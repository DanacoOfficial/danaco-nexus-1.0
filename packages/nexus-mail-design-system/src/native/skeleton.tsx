// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/native/skeleton.tsx
// Responsibility:   Implements skeleton.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { type DimensionValue, View } from 'react-native';
import { type NativeTheme, useStyles } from './theme.js';

export type SkeletonShape = 'line' | 'circle' | 'block';

export interface SkeletonProps {
  shape?: SkeletonShape;
  width?: DimensionValue;
  height?: DimensionValue;
}

function createStyles(theme: NativeTheme) {
  const { color, space, radius } = theme;
  return {
    base: { backgroundColor: color.subtle },
    line: { width: '100%', height: 14, borderRadius: radius.sm },
    circle: { width: theme.control.md, height: theme.control.md, borderRadius: radius.full },
    block: { width: theme.control.lg, height: theme.control.lg, borderRadius: radius.md },
    list: { gap: 0 },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: space[3],
      paddingHorizontal: space[4],
      paddingVertical: space[3],
      borderBottomWidth: 1,
      borderBottomColor: color.border,
    },
    rowText: { flex: 1, gap: space[2] },
  } as const;
}

/** Static placeholder. It does not animate, so it is safe for users who reduce motion. */
export function Skeleton({ shape = 'line', width, height }: SkeletonProps) {
  const styles = useStyles(createStyles);
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.base,
        styles[shape],
        width === undefined ? null : { width },
        height === undefined ? null : { height },
      ]}
    />
  );
}

export interface SkeletonListProps {
  rows?: number;
  /** Accessible name announced once for the whole list. */
  label: string;
}

export function SkeletonList({ rows = 6, label }: SkeletonListProps) {
  const styles = useStyles(createStyles);
  return (
    <View accessible accessibilityLabel={label} accessibilityState={{ busy: true }} style={styles.list}>
      {Array.from({ length: rows }, (_, index) => (
        <View key={index} style={styles.row}>
          <Skeleton shape="circle" width={32} height={32} />
          <View style={styles.rowText}>
            <Skeleton width="45%" height={12} />
            <Skeleton width="80%" height={12} />
          </View>
        </View>
      ))}
    </View>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
