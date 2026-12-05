// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-one-design-system-brand/test/brand.test.ts
// Responsibility:   Implements brand.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it, onTestFinished } from 'vitest';
import {
  centred,
  document,
  embed,
  fileIcon,
  macIcon,
  mockup,
  parseSvg,
  place,
  privateIcon,
  tile,
} from '../src/compose';
import {
  generateAssets,
  installChromiumOverrides,
  loadSources,
  DESKTOP_ENTRY,
} from '../src/generate';
import { buildIcns, readIcnsTypes } from '../src/icns';
import { buildIco, readIcoEntries } from '../src/ico';
import { readPngInfo } from '../src/png';

const logoDir = fileURLToPath(new URL('../src/logo', import.meta.url));
const sources = loadSources(logoDir);
const outDir = mkdtempSync(join(tmpdir(), 'nx-brand-'));
afterAll(() => rmSync(outDir, { recursive: true, force: true }));
const result = generateAssets(sources, outDir);
const read = (path: string) => readFileSync(join(outDir, path));

describe('logo sources', () => {
  it('ship five directions, each in light, dark and monochrome', () => {
    expect(sources.directions.map((d) => d.name)).toEqual([
      '1-single-arch',
      '2-open-orbit',
      '3-gate',
      '4-ring',
      '5-satellite',
    ]);
    for (const d of sources.directions) {
      expect([d.light.width, d.dark.width, d.mono.width]).toEqual([512, 512, 512]);
    }
  });

  it('keep the monochrome selected mark single-colour', () => {
    const colours = new Set(sources.symbol.svg.match(/#[0-9a-f]{3,8}\b|currentColor/gi));
    expect([...colours].filter((c) => !['#fff', '#000'].includes(c.toLowerCase()))).toEqual([
      'currentColor',
    ]);
    expect(sources.symbol.svg).not.toContain('opacity');
  });
});

describe('generated assets', () => {
  it('writes every platform and store family', () => {
    for (const prefix of [
      'logo/',
      'favicon/',
      'windows/',
      'macos/',
      'linux/',
      'splash/',
      'banners/',
      'store/microsoft/',
      'store/mac-app-store/',
      'store/flathub/',
      'store/snap/',
      'store/google-play/',
      'android/res/',
      'chromium/',
      'mockups/',
    ]) {
      expect(result.files.some((f) => f.startsWith(prefix))).toBe(true);
    }
  });

  it('renders PNGs at the declared sizes', () => {
    expect(readPngInfo(read('favicon/favicon-180.png'))).toMatchObject({
      width: 180,
      height: 180,
      hasAlpha: true,
    });
    expect(readPngInfo(read('android/res/mipmap-xxxhdpi/app_icon.png'))).toMatchObject({
      width: 192,
      height: 192,
    });
    expect(readPngInfo(read('store/google-play/feature-1024x500.png'))).toMatchObject({
      width: 1024,
      height: 500,
    });
    expect(readPngInfo(read('linux/hicolor/512x512/apps/nexus-one.png'))).toMatchObject({
      width: 512,
      height: 512,
    });
    expect(readPngInfo(read('store/microsoft/Wide310x150Logo.png'))).toMatchObject({
      width: 310,
      height: 150,
    });
    expect(readPngInfo(read('splash/splash-dark.png'))).toMatchObject({
      width: 1920,
      height: 1080,
    });
    expect(readPngInfo(read('store/mac-app-store/icon-1024.png'))).toMatchObject({
      width: 1024,
      height: 1024,
    });
  });

  it('builds multi-size ICO and ICNS containers', () => {
    expect(readIcoEntries(read('windows/nexus-one.ico')).map((e) => e.width)).toEqual([
      16, 20, 24, 32, 40, 48, 64, 96, 128, 256,
    ]);
    expect(readIcoEntries(read('favicon/favicon.ico')).map((e) => e.width)).toEqual([16, 32, 48]);
    expect(readIcnsTypes(read('macos/nexus-one.icns'))).toEqual([
      'icp4',
      'icp5',
      'ic11',
      'icp6',
      'ic12',
      'ic07',
      'ic08',
      'ic13',
      'ic09',
      'ic14',
      'ic10',
    ]);
    expect(readPngInfo(read('macos/AppIcon.iconset/icon_512x512@2x.png')).width).toBe(1024);
  });

  it('mirrors the Chromium theme layout and emits XPM', () => {
    const theme = 'chromium/chrome/app/theme/chromium';
    expect(result.files).toContain(`${theme}/win/chromium.ico`);
    expect(result.files).toContain(`${theme}/mac/app.icns`);
    expect(read(`${theme}/linux/product_logo_32.xpm`).toString('ascii', 0, 9)).toBe('/* XPM */');
  });

  it('writes a valid desktop entry', () => {
    expect(read('linux/nexus-one.desktop').toString()).toBe(DESKTOP_ENTRY);
    expect(DESKTOP_ENTRY).toMatch(/^\[Desktop Entry\]\nVersion=1\.0\nType=Application\n/);
    expect(DESKTOP_ENTRY).toContain('Categories=Network;WebBrowser;');
  });

  it('installs Chromium overrides', () => {
    const overrides = mkdtempSync(join(tmpdir(), 'nx-overrides-'));
    onTestFinished(() => rmSync(overrides, { recursive: true, force: true }));
    const count = installChromiumOverrides(outDir, overrides, result.files);
    expect(count).toBe(result.files.filter((f) => f.startsWith('chromium/')).length);
    expect(existsSync(join(overrides, 'chrome/app/theme/chromium/product_logo_256.png'))).toBe(
      true,
    );
  });
});

describe('composition', () => {
  const icon = parseSvg(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs><linearGradient id="g"/></defs><rect fill="url(#g)"/></svg>',
  );

  it('rejects sources without a viewBox', () => {
    expect(() => parseSvg('<svg></svg>')).toThrow('SVG source needs a viewBox');
  });

  it('prefixes ids when embedding', () => {
    expect(embed(icon, 'p')).toBe(
      '<defs><linearGradient id="p-g"/></defs><rect fill="url(#p-g)"/>',
    );
    expect(place(icon, 'q', 10, 20, 256)).toContain('translate(10 20) scale(0.5)');
  });

  it('builds documents with and without backgrounds', () => {
    expect(document(10, 10, '')).not.toContain('<rect');
    expect(document(10, 10, '', '#fff')).toContain('<rect width="10" height="10" fill="#fff"/>');
  });

  it('lays out the macOS grid, file, private, tile and centred compositions', () => {
    expect(macIcon(icon)).toContain('translate(100 100) scale(1.609375)');
    expect(fileIcon(icon, 'PDF')).toContain('>PDF</text>');
    expect(fileIcon(icon, '')).not.toContain('<text');
    expect(privateIcon(icon)).toContain('fill="#1D1B22"');
    expect(tile(icon, 310, 150, 0.6, '#000')).toContain('translate(110 30) scale(0.17578125)');
    expect(centred(icon, 100, 100, '#fff', 50)).toContain('translate(25 25)');
    expect(mockup('x', icon, icon, icon)).toContain('Nexus One — x');
  });
});

describe('containers', () => {
  const png = (size: number) => {
    const buf = Buffer.alloc(33);
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(buf);
    buf.write('IHDR', 12, 'ascii');
    buf.writeUInt32BE(size, 16);
    buf.writeUInt32BE(size, 20);
    buf.writeUInt8(2, 25);
    return buf;
  };

  it('validates PNG input', () => {
    expect(() => readPngInfo(Buffer.from('nope'))).toThrow('Not a PNG file');
    expect(readPngInfo(png(8)).hasAlpha).toBe(false);
  });

  it('validates ICO input and limits', () => {
    expect(() => buildIco([])).toThrow('at least one image');
    expect(() => buildIco([png(512)])).toThrow('at most 256px');
    expect(() => readIcoEntries(Buffer.alloc(6, 1))).toThrow('Not an .ico file');
  });

  it('validates ICNS input', () => {
    expect(() => buildIcns([png(48)])).toThrow('Unsupported ICNS image size 48x48');
    expect(() => readIcnsTypes(Buffer.from('nope1234'))).toThrow('Not an .icns file');
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
