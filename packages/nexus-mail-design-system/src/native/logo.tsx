// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/native/logo.tsx
// Responsibility:   Implements logo.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { Image, type ImageSourcePropType } from 'react-native';
import { useTheme } from './theme.js';

/** Raster mark: `@nexus-mail/brand` writes PNG files per theme and density into `expo/`. */
export interface NativeLogoMark {
  name: string;
  aspectRatio: number;
  light: ImageSourcePropType;
  dark: ImageSourcePropType;
}

export interface LogoProps {
  mark: NativeLogoMark;
  height?: number;
  label?: string;
}

export function Logo({ mark, height = 32, label }: LogoProps) {
  const theme = useTheme();
  const name = label ?? mark.name;
  return (
    <Image
      source={theme.dark ? mark.dark : mark.light}
      accessible={name !== ''}
      accessibilityRole="image"
      accessibilityLabel={name === '' ? undefined : name}
      resizeMode="contain"
      style={{ height, width: height * mark.aspectRatio }}
    />
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
