// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-desktop/src/config.js
// Responsibility:   Implements config.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use strict';
// Ustawienia aplikacji (plik JSON w katalogu danych) i klucz urządzenia zaszyfrowany
// przez safeStorage (DPAPI konta Windows). Klucza nigdy nie pokazujemy w interfejsie.

const fs = require('node:fs');
const path = require('node:path');

const DEFAULTS = {
  serverUrl: 'https://app.danaco-nexus.pl',
  shortcut: 'Control+Space',
  screenShortcut: 'Control+Shift+Space',
  autostart: false,
  agentEnabled: true,
  allowFiles: true,
  allowScreenshots: true,
  allowPowershell: true,
  // Automatyczne otwieranie pobranych .docx/.xlsx/.pptx/.odt/.ods/.odp (src/downloaded.js).
  // Wyłączone do decyzji właściciela; bez pola w ustawieniach, tylko w pliku.
  openOfficeDownloads: false,
  autoUpdate: true,
  panelUsesDeviceKey: false,
  panelWidth: 440,
  tabOffset: 0.5,
  window: null,
};

const KEY_PREFIX = 'nxd_';
// Dawny adres domyślny: pod domeną główną działa teraz Nexus Home, a aplikacja przeszła na app.
const FORMER_DEFAULT_SERVER_URL = 'https://danaco-nexus.pl';

class Config {
  /**
   * @param {string} directory katalog danych aplikacji
   * @param {{isEncryptionAvailable: () => boolean, encryptString: (s: string) => Buffer, decryptString: (b: Buffer) => string}} safeStorage
   */
  constructor(directory, safeStorage) {
    this.directory = directory;
    this.file = path.join(directory, 'ustawienia.json');
    this.keyFile = path.join(directory, 'klucz-urzadzenia.bin');
    this.safeStorage = safeStorage;
    this.values = { ...DEFAULTS };
    this.load();
  }

  load() {
    try {
      const stored = JSON.parse(fs.readFileSync(this.file, 'utf8'));
      if (stored && typeof stored === 'object') this.values = { ...DEFAULTS, ...stored };
      if (normalizeServerUrl(this.values.serverUrl) === FORMER_DEFAULT_SERVER_URL) this.values.serverUrl = DEFAULTS.serverUrl;
    } catch {
      this.values = { ...DEFAULTS };
    }
  }

  get(name) {
    return this.values[name];
  }

  /** Zapisuje zmienione pola (tylko znane klucze, z kontrolą typów). */
  update(changes) {
    for (const [key, value] of Object.entries(changes || {})) {
      if (!(key in DEFAULTS)) continue;
      const expected = DEFAULTS[key] === null ? 'object' : typeof DEFAULTS[key];
      if (value !== null && typeof value !== expected) continue;
      this.values[key] = value;
    }
    this.values.serverUrl = normalizeServerUrl(this.values.serverUrl) || DEFAULTS.serverUrl;
    this.values.panelWidth = Math.min(900, Math.max(340, Number(this.values.panelWidth) || DEFAULTS.panelWidth));
    fs.mkdirSync(this.directory, { recursive: true });
    const temporary = `${this.file}.tmp`;
    fs.writeFileSync(temporary, JSON.stringify(this.values, null, 2), 'utf8');
    fs.renameSync(temporary, this.file);
    return this.values;
  }

  hasDeviceKey() {
    return fs.existsSync(this.keyFile);
  }

  /** Klucz urządzenia albo pusty napis (brak, uszkodzony plik, inny użytkownik Windows). */
  deviceKey() {
    try {
      const data = fs.readFileSync(this.keyFile);
      const key = this.safeStorage.decryptString(data);
      return key.startsWith(KEY_PREFIX) ? key : '';
    } catch {
      return '';
    }
  }

  setDeviceKey(key) {
    const value = String(key || '').trim();
    if (!/^nxd_[A-Za-z0-9_-]{20,}$/.test(value)) {
      throw new Error('To nie jest klucz urządzenia Nexusa (powinien zaczynać się od „nxd_”).');
    }
    if (!this.safeStorage.isEncryptionAvailable()) {
      throw new Error('Szyfrowanie Windows (DPAPI) jest niedostępne – klucz nie może zostać zapisany.');
    }
    fs.mkdirSync(this.directory, { recursive: true });
    fs.writeFileSync(this.keyFile, this.safeStorage.encryptString(value), { mode: 0o600 });
  }

  clearDeviceKey() {
    fs.rmSync(this.keyFile, { force: true });
  }
}

/** Adres serwera w postaci https://host[:port] (bez ścieżki); pusty napis, gdy nieprawidłowy. */
function normalizeServerUrl(value) {
  try {
    const url = new URL(String(value || '').trim());
    if (url.protocol !== 'https:' && !(url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname))) {
      return '';
    }
    return url.origin;
  } catch {
    return '';
  }
}

/**
 * Domena witryny serwera: nazwa hosta bez pierwszej etykiety (app.danaco-nexus.pl → danaco-nexus.pl).
 * Logowanie prowadzi przez Nexus Home pod domeną główną, a chmura działa w osobnej poddomenie,
 * więc okno aplikacji obejmuje całą domenę, nie tylko host aplikacji.
 */
function siteHostname(hostname) {
  const labels = String(hostname || '').toLowerCase().split('.');
  if (labels.length < 3 || /^[\d.]+$/.test(hostname)) return labels.join('.');
  return labels.slice(1).join('.');
}

module.exports = { Config, DEFAULTS, normalizeServerUrl, siteHostname };

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
