// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-desktop/src/updates.js
// Responsibility:   Implements updates.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use strict';
// Automatyczna aktualizacja (electron-updater, dostawca „generic”): kanał leży na serwerze Nexusa.
// Włącza się tylko w kompilacji z nazwą wydawcy certyfikatu (publisherName w app-update.yml):
// tylko wtedy electron-updater sprawdza podpis pobranego instalatora, nie tylko sumę z latest.yml.

const fs = require('node:fs');
const path = require('node:path');

const SPRAWDZANIE_CO_MS = 6 * 60 * 60 * 1000;
const PIERWSZE_SPRAWDZENIE_MS = 30_000;

function opis(error) {
  return String(error && error.message ? error.message : error);
}

class Aktualizacje {
  constructor({
    app,
    config,
    serverUrl,
    log,
    onDownloaded,
    loadUpdater = () => require('electron-updater').autoUpdater,
    env = process.env,
    readUpdateConfig = () => fs.readFileSync(path.join(process.resourcesPath, 'app-update.yml'), 'utf8'),
    setTimer = setInterval,
    setDelay = setTimeout,
  }) {
    Object.assign(this, { app, config, serverUrl, log, onDownloaded, loadUpdater, env, readUpdateConfig, setTimer, setDelay });
    this.updater = null;
    this.timers = [];
  }

  /** Czy kompilacja zna nazwę wydawcy certyfikatu (budowa z DANACO_NEXUS_1_SIGNATURE_PUBLISHER). */
  hasPublisher() {
    try {
      return /^publisherName:/m.test(this.readUpdateConfig());
    } catch {
      return false;
    }
  }

  /** Spakowana aplikacja z nazwą wydawcy, której użytkownik nie wyłączył aktualizacji (ustawienie, DANACO_NEXUS_1_UPDATES=0). */
  enabled() {
    return (
      this.app.isPackaged &&
      this.config.get('autoUpdate') !== false &&
      this.env.DANACO_NEXUS_1_UPDATES !== '0' &&
      this.hasPublisher()
    );
  }

  start() {
    if (!this.enabled()) {
      this.log.info('Automatyczne aktualizacje wyłączone', { packaged: this.app.isPackaged });
      return false;
    }
    this.updater = this.loadUpdater();
    this.updater.setFeedURL({ provider: 'generic', url: `${this.serverUrl().replace(/\/+$/, '')}/aktualizacje/desktop` });
    this.updater.autoDownload = true;
    this.updater.autoInstallOnAppQuit = true;
    this.updater.allowPrerelease = false;
    this.updater.on('update-available', (info) => this.log.info('Dostępna aktualizacja', { version: info.version }));
    this.updater.on('update-downloaded', (info) => {
      this.log.info('Aktualizacja pobrana', { version: info.version });
      this.onDownloaded({ version: info.version });
    });
    this.updater.on('error', (error) => this.log.warn('Aktualizacja nie powiodła się', { message: opis(error) }));
    this.timers.push(this.setDelay(() => this.check(), PIERWSZE_SPRAWDZENIE_MS));
    this.timers.push(this.setTimer(() => this.check(), SPRAWDZANIE_CO_MS));
    return true;
  }

  async check() {
    if (!this.updater) return null;
    try {
      return await this.updater.checkForUpdates();
    } catch (error) {
      this.log.warn('Sprawdzenie aktualizacji nie powiodło się', { message: opis(error) });
      return null;
    }
  }

  /** Zamyka aplikację i instaluje pobraną wersję (po zgodzie użytkownika). */
  installNow() {
    if (this.updater) this.updater.quitAndInstall(false, true);
  }

  stop() {
    for (const timer of this.timers) {
      clearTimeout(timer);
      clearInterval(timer);
    }
    this.timers = [];
  }
}

module.exports = { Aktualizacje, SPRAWDZANIE_CO_MS, PIERWSZE_SPRAWDZENIE_MS };

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
