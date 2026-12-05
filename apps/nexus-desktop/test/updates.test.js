// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-desktop/test/updates.test.js
// Responsibility:   Implements updates.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const { Aktualizacje } = require('../src/updates');
const { sprawdzWersje } = require('../src/version');

const log = { info() {}, warn() {} };

function fakeUpdater() {
  const updater = new EventEmitter();
  updater.feed = null;
  updater.checks = 0;
  updater.installed = false;
  updater.setFeedURL = (feed) => {
    updater.feed = feed;
  };
  updater.checkForUpdates = async () => {
    updater.checks += 1;
    return { updateInfo: { version: '1.3.0' } };
  };
  updater.quitAndInstall = () => {
    updater.installed = true;
  };
  return updater;
}

function create({ packaged = true, autoUpdate = true, env = {}, updater = fakeUpdater(), publisher = true } = {}) {
  const timers = [];
  const downloaded = [];
  const instance = new Aktualizacje({
    app: { isPackaged: packaged },
    config: { get: (name) => (name === 'autoUpdate' ? autoUpdate : undefined) },
    serverUrl: () => 'https://app.danaco-nexus.pl/',
    log,
    onDownloaded: (info) => downloaded.push(info),
    loadUpdater: () => updater,
    env,
    readUpdateConfig: () => {
      if (!publisher) return 'provider: generic\nurl: https://app.danaco-nexus.pl/aktualizacje/desktop\n';
      return 'provider: generic\nurl: https://app.danaco-nexus.pl/aktualizacje/desktop\npublisherName:\n  - Danaco Holding Group\n';
    },
    setTimer: (callback, ms) => timers.push({ callback, ms, kind: 'interval' }) && timers[timers.length - 1],
    setDelay: (callback, ms) => timers.push({ callback, ms, kind: 'delay' }) && timers[timers.length - 1],
  });
  return { instance, updater, timers, downloaded };
}

test('niespakowana aplikacja nie aktualizuje się', () => {
  const { instance, updater } = create({ packaged: false });
  assert.equal(instance.start(), false);
  assert.equal(updater.feed, null);
});

test('kompilacja bez nazwy wydawcy certyfikatu nie włącza aktualizacji', () => {
  const { instance, updater } = create({ publisher: false });
  assert.equal(instance.start(), false);
  assert.equal(updater.feed, null);
});

test('brak pliku app-update.yml też wyłącza aktualizacje', () => {
  const { instance } = create();
  instance.readUpdateConfig = () => {
    throw new Error('ENOENT');
  };
  assert.equal(instance.enabled(), false);
});

test('użytkownik i zmienna środowiska mogą wyłączyć aktualizacje', () => {
  assert.equal(create({ autoUpdate: false }).instance.start(), false);
  assert.equal(create({ env: { DANACO_NEXUS_1_UPDATES: '0' } }).instance.start(), false);
});

test('kanał aktualizacji wskazuje serwer Nexusa', () => {
  const { instance, updater } = create();
  assert.equal(instance.start(), true);
  assert.deepEqual(updater.feed, { provider: 'generic', url: 'https://app.danaco-nexus.pl/aktualizacje/desktop' });
  assert.equal(updater.autoDownload, true);
  assert.equal(updater.allowPrerelease, false);
});

test('pierwsze sprawdzenie po zwłoce, kolejne co sześć godzin', async () => {
  const { instance, updater, timers } = create();
  instance.start();
  assert.deepEqual(timers.map((timer) => [timer.kind, timer.ms]), [['delay', 30_000], ['interval', 6 * 60 * 60 * 1000]]);
  await timers[0].callback();
  assert.equal(updater.checks, 1);
});

test('pobrana aktualizacja trafia do użytkownika, a instalacja zamyka aplikację', () => {
  const { instance, updater, downloaded } = create();
  instance.start();
  updater.emit('update-downloaded', { version: '1.3.0' });
  assert.deepEqual(downloaded, [{ version: '1.3.0' }]);
  instance.installNow();
  assert.equal(updater.installed, true);
});

test('błąd sprawdzenia nie przerywa aplikacji', async () => {
  const updater = fakeUpdater();
  updater.checkForUpdates = async () => {
    throw new Error('brak sieci');
  };
  const { instance } = create({ updater });
  instance.start();
  assert.equal(await instance.check(), null);
});

test('wersja minimalna: odpowiedź serwera albo null', async () => {
  const odpowiedz = (status, tresc) => ({ ok: status === 200, json: async () => tresc });
  const dane = { wymagana_aktualizacja: true, komunikat: 'Zaktualizuj', wersja_minimalna: '1.2.0', adres_pobierania: '/pobierz/x' };
  const adresy = [];
  const wynik = await sprawdzWersje({
    serverUrl: 'https://app.danaco-nexus.pl',
    version: '1.0.0',
    fetchImpl: async (adres) => {
      adresy.push(String(adres));
      return odpowiedz(200, dane);
    },
  });
  assert.deepEqual(wynik, dane);
  assert.equal(adresy[0], 'https://app.danaco-nexus.pl/api/klienci/wersja-minimalna?klient=desktop&wersja=1.0.0');
  assert.equal(await sprawdzWersje({ serverUrl: 'https://x.pl', version: '1.0.0', fetchImpl: async () => odpowiedz(404, {}) }), null);
  assert.equal(await sprawdzWersje({ serverUrl: 'https://x.pl', version: '1.0.0', fetchImpl: async () => odpowiedz(200, { inne: 1 }) }), null);
  assert.equal(
    await sprawdzWersje({
      serverUrl: 'https://x.pl',
      version: '1.0.0',
      fetchImpl: async () => {
        throw new Error('sieć');
      },
    }),
    null,
  );
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
