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
