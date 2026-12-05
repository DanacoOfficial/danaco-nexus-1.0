// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-one-design-system-brand/src/generate.ts
// Responsibility:   Implements generate.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import {
  centred,
  fileIcon,
  macIcon,
  mockup,
  parseSvg,
  privateIcon,
  tile,
  type SvgSource,
} from './compose.ts';
import { SELECTED, vectorIcon } from './draw.ts';
import { buildIcns } from './icns.ts';
import { buildIco } from './ico.ts';

export type Rasterizer = (svg: string, width: number, height: number) => Buffer;

/** Rasterizes with librsvg (rsvg-convert), the renderer used by GNOME and Flathub tooling. */
export const rsvgRasterizer: Rasterizer = (svg, width, height) =>
  execFileSync(
    'rsvg-convert',
    ['--width', String(width), '--height', String(height), '--format', 'png'],
    {
      input: svg,
      maxBuffer: 64 * 1024 * 1024,
    },
  );

/** Converts PNG to XPM with ImageMagick; XPM is still read by the X11 window icon code path. */
export const imagemagickXpm = (png: Buffer): Buffer =>
  execFileSync('magick', ['png:-', 'xpm:-'], { input: png, maxBuffer: 16 * 1024 * 1024 });

export interface Sources {
  appIcon: SvgSource;
  favicon: SvgSource;
  symbol: SvgSource;
  lockup: SvgSource;
  lockupDark: SvgSource;
  directions: { name: string; light: SvgSource; dark: SvgSource; mono: SvgSource }[];
}

export function loadSources(logoDir: string): Sources {
  const read = (file: string) => parseSvg(readFileSync(join(logoDir, file), 'utf8'));
  const directionFiles = readdirSync(join(logoDir, 'directions')).filter((f) => f.endsWith('.svg'));
  const names = [
    ...new Set(directionFiles.map((f) => f.replace(/-(light|dark|mono)\.svg$/, ''))),
  ].sort();
  return {
    appIcon: read('app-icon.svg'),
    favicon: read('favicon.svg'),
    symbol: read('symbol.svg'),
    lockup: read('lockup.svg'),
    lockupDark: read('lockup-dark.svg'),
    directions: names.map((name) => ({
      name,
      light: read(`directions/${name}-light.svg`),
      dark: read(`directions/${name}-dark.svg`),
      mono: read(`directions/${name}-mono.svg`),
    })),
  };
}

export const DESKTOP_ENTRY = `[Desktop Entry]
Version=1.0
Type=Application
Name=Nexus One
GenericName=Web Browser
GenericName[pl]=Przeglądarka internetowa
Comment=Browse the web with Nexus One
Comment[pl]=Przeglądaj internet w Nexus One
Exec=/usr/bin/nexus-one %U
StartupNotify=true
StartupWMClass=nexus-one
Terminal=false
Icon=nexus-one
Categories=Network;WebBrowser;
MimeType=application/pdf;application/xhtml+xml;text/html;text/xml;image/svg+xml;x-scheme-handler/http;x-scheme-handler/https;
Keywords=browser;internet;web;www;
Actions=new-window;new-private-window;

[Desktop Action new-window]
Name=New Window
Name[pl]=Nowe okno
Exec=/usr/bin/nexus-one

[Desktop Action new-private-window]
Name=New Private Window
Name[pl]=Nowe okno prywatne
Exec=/usr/bin/nexus-one --incognito
`;

export interface GenerateResult {
  files: string[];
}

/** Writes every derived asset under `outDir`; returns the relative paths written. */
export function generateAssets(
  sources: Sources,
  outDir: string,
  rasterize: Rasterizer = rsvgRasterizer,
  toXpm: (png: Buffer) => Buffer = imagemagickXpm,
): GenerateResult {
  const files: string[] = [];
  const write = (path: string, content: string | Buffer) => {
    const target = join(outDir, path);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, content);
    files.push(path);
  };
  const png = (source: string, size: number, height = size) => rasterize(source, size, height);
  const icon = sources.appIcon.svg;
  const mac = macIcon(sources.appIcon);

  // Logo files for documentation and marketing.
  write('logo/app-icon.svg', icon);
  write('logo/favicon.svg', sources.favicon.svg);
  write('logo/symbol.svg', sources.symbol.svg);
  write('logo/lockup.svg', sources.lockup.svg);
  write('logo/lockup-dark.svg', sources.lockupDark.svg);
  const lockupHeight = 256;
  const lockupWidth = Math.round((sources.lockup.width * lockupHeight) / sources.lockup.height);
  write('logo/lockup.png', rasterize(sources.lockup.svg, lockupWidth, lockupHeight));
  write('logo/lockup-dark.png', rasterize(sources.lockupDark.svg, lockupWidth, lockupHeight));

  // Favicons (portals) — SVG first, ICO and PNG fallbacks, Apple touch icon at 180px.
  // Below 24px the Danaco Nexus rules drop the glow, so the small sizes use the flat source.
  const small = sources.favicon.svg;
  write('favicon/favicon.svg', small);
  write('favicon/favicon.ico', buildIco([16, 32, 48].map((s) => png(s < 24 ? small : icon, s))));
  for (const size of [16, 32, 48, 64, 128, 180, 192, 256, 512])
    write(`favicon/favicon-${size}.png`, png(size < 24 ? small : icon, size));

  // Windows: application and file-type icons, Start menu tiles.
  const winSizes = [16, 20, 24, 32, 40, 48, 64, 96, 128, 256];
  const ico = (svg: string) => buildIco(winSizes.map((s) => png(svg, s)));
  write('windows/nexus-one.ico', ico(icon));
  write('windows/nexus-one-doc.ico', ico(fileIcon(sources.appIcon, '')));
  write('windows/nexus-one-pdf.ico', ico(fileIcon(sources.appIcon, 'PDF')));
  write('windows/nexus-one-private.ico', ico(privateIcon(sources.symbol)));
  write('windows/tiles/Logo.png', png(tile(sources.appIcon, 150, 150, 0.6), 150));
  write('windows/tiles/SmallLogo.png', png(tile(sources.appIcon, 70, 70, 0.6), 70));

  // macOS: Apple icon grid, iconset for iconutil and a ready .icns.
  const macSizes = [16, 32, 64, 128, 256, 512, 1024];
  const macPngs = new Map(macSizes.map((s) => [s, png(mac, s)]));
  write('macos/nexus-one.icns', buildIcns(macSizes.map((s) => macPngs.get(s)!)));
  for (const size of [16, 32, 128, 256, 512]) {
    write(`macos/AppIcon.iconset/icon_${size}x${size}.png`, macPngs.get(size)!);
    write(`macos/AppIcon.iconset/icon_${size}x${size}@2x.png`, macPngs.get(size * 2)!);
  }
  write('macos/app-icon-1024.svg', mac);

  // Linux: hicolor theme, scalable icon, desktop entry.
  for (const size of [16, 22, 24, 32, 48, 64, 128, 256, 512]) {
    write(`linux/hicolor/${size}x${size}/apps/nexus-one.png`, png(icon, size));
  }
  write('linux/hicolor/scalable/apps/nexus-one.svg', icon);
  write('linux/nexus-one.desktop', DESKTOP_ENTRY);

  // Splash screens and banners.
  write(
    'splash/splash-light.png',
    png(centred(sources.lockup, 1920, 1080, '#f5f6fb', 720), 1920, 1080),
  );
  write(
    'splash/splash-dark.png',
    png(centred(sources.lockupDark, 1920, 1080, '#1a1a1e', 720), 1920, 1080),
  );
  write(
    'banners/social-1280x640.png',
    png(centred(sources.lockup, 1280, 640, '#f5f6fb', 640), 1280, 640),
  );
  write(
    'banners/social-1280x640-dark.png',
    png(centred(sources.lockupDark, 1280, 640, '#1a1a1e', 640), 1280, 640),
  );
  write(
    'banners/readme-1600x400.png',
    png(centred(sources.lockup, 1600, 400, '#f5f6fb', 720), 1600, 400),
  );

  // Stores.
  const ms: [string, number, number, number][] = [
    ['StoreLogo.png', 50, 50, 0.9],
    ['Square44x44Logo.png', 44, 44, 0.9],
    ['Square44x44Logo.scale-200.png', 88, 88, 0.9],
    ['Square150x150Logo.png', 150, 150, 0.6],
    ['Square310x310Logo.png', 310, 310, 0.6],
    ['Wide310x150Logo.png', 310, 150, 0.6],
  ];
  for (const [file, w, h, f] of ms)
    write(`store/microsoft/${file}`, png(tile(sources.appIcon, w, h, f), w, h));
  write(
    'store/microsoft/SplashScreen.png',
    png(centred(sources.lockup, 620, 300, '#f5f6fb', 440), 620, 300),
  );
  write(
    'store/microsoft/Poster-720x1080.png',
    png(centred(sources.lockupDark, 720, 1080, '#1a1a1e', 560), 720, 1080),
  );
  write('store/mac-app-store/icon-1024.png', macPngs.get(1024)!);
  write('store/flathub/pl.danaco.NexusOne.svg', icon);
  write('store/flathub/pl.danaco.NexusOne-128.png', png(icon, 128));
  write('store/flathub/pl.danaco.NexusOne-256.png', png(icon, 256));
  write('store/snap/icon-256.png', png(icon, 256));
  write(
    'store/snap/banner-1920x640.png',
    png(centred(sources.lockup, 1920, 640, '#f5f6fb', 900), 1920, 640),
  );

  // Android: launcher icons per density and the Google Play listing (ADR-0040).
  const densities: [string, number][] = [
    ['mdpi', 48],
    ['hdpi', 72],
    ['xhdpi', 96],
    ['xxhdpi', 144],
    ['xxxhdpi', 192],
  ];
  for (const [density, size] of densities)
    write(`android/res/mipmap-${density}/app_icon.png`, png(icon, size));
  write('store/google-play/icon-512.png', png(icon, 512));
  write(
    'store/google-play/feature-1024x500.png',
    png(centred(sources.lockupDark, 1024, 500, '#1a1a1e', 640), 1024, 500),
  );

  // Chromium theme overrides (paths mirror //chrome/app/theme/chromium).
  const theme = 'chromium/chrome/app/theme/chromium';
  for (const size of [16, 24, 48, 64, 128, 256])
    write(`${theme}/product_logo_${size}.png`, png(icon, size));
  write(
    `${theme}/product_logo_22_mono.png`,
    png(sources.symbol.svg.replace(/currentColor/g, '#ffffff'), 22),
  );
  write(`${theme}/product_logo.svg`, icon);
  write(`${theme}/product_logo_animation.svg`, icon);
  for (const size of [24, 48, 64, 128, 256])
    write(`${theme}/linux/product_logo_${size}.png`, png(icon, size));
  write(`${theme}/linux/product_logo_32.xpm`, toXpm(png(icon, 32)));
  write(`${theme}/win/chromium.ico`, ico(icon));
  write(`${theme}/win/chromium_doc.ico`, ico(fileIcon(sources.appIcon, '')));
  write(`${theme}/win/chromium_pdf.ico`, ico(fileIcon(sources.appIcon, 'PDF')));
  write(`${theme}/win/incognito.ico`, ico(privateIcon(sources.symbol)));
  write(`${theme}/win/app_list.ico`, ico(icon));
  write(`${theme}/win/isolated.ico`, ico(icon));
  write(`${theme}/win/tiles/Logo.png`, png(tile(sources.appIcon, 150, 150, 0.6), 150));
  write(`${theme}/win/tiles/SmallLogo.png`, png(tile(sources.appIcon, 70, 70, 0.6), 70));
  write(`${theme}/mac/app.icns`, buildIcns(macSizes.map((s) => macPngs.get(s)!)));
  for (const size of [16, 32, 64, 128, 256, 512, 1024]) {
    write(
      `${theme}/mac/Assets.xcassets/AppIcon.appiconset/appicon_${size}.png`,
      macPngs.get(size)!,
    );
  }
  write(`${theme}/mac/Assets.xcassets/Icon.iconset/icon_256x256.png`, macPngs.get(256)!);
  write(`${theme}/mac/Assets.xcassets/Icon.iconset/icon_256x256@2x.png`, macPngs.get(512)!);

  // Product vector icons (infobars, chips, about page), paths mirror //components/vector_icons.
  const vectors = 'chromium/components/vector_icons/chromium';
  write(`${vectors}/product.icon`, vectorIcon(SELECTED, false));
  write(`${vectors}/product_refresh.icon`, vectorIcon(SELECTED, true));
  // Location bar chip and dark infobars draw the omnibox copies of the product icon.
  const omnibox = 'chromium/components/omnibox/browser/vector_icons';
  for (const name of ['chrome_product', 'product_chrome_refresh_old', 'product_old'])
    write(`${omnibox}/${name}.icon`, vectorIcon(SELECTED, false));

  // Logo direction mockups (docs/brand).
  for (const direction of sources.directions) {
    const svg = mockup(direction.name, direction.light, direction.dark, direction.mono);
    write(`mockups/${direction.name}.svg`, svg);
    write(`mockups/${direction.name}.png`, rasterize(svg, 1800, 1200));
    for (const variant of ['light', 'dark', 'mono'] as const) {
      write(`directions/${direction.name}-${variant}.svg`, direction[variant].svg);
    }
  }
  return { files };
}

/** Copies the generated Chromium overrides into the browser overlay repository. */
export function installChromiumOverrides(
  assetsDir: string,
  overridesDir: string,
  files: string[],
): number {
  let count = 0;
  for (const file of files.filter((f) => f.startsWith('chromium/'))) {
    const target = join(overridesDir, file.slice('chromium/'.length));
    mkdirSync(dirname(target), { recursive: true });
    copyFileSync(join(assetsDir, file), target);
    count += 1;
  }
  return count;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
