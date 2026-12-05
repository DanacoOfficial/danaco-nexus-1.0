// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-desktop/test/paths.test.js
// Responsibility:   Implements paths.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {
  hasShortNameAlias,
  isNetworkPath,
  isSensitivePath,
  nameMatcher,
  normalizeExtensions,
  resolveFolders,
  shouldSkipDir,
} = require('../src/agent/paths');

const KNOWN = {
  home: 'C:\\Users\\Jan',
  desktop: 'C:\\Users\\Jan\\OneDrive\\Pulpit',
  documents: 'C:\\Users\\Jan\\Documents',
  downloads: 'C:\\Users\\Jan\\Downloads',
  pictures: 'C:\\Users\\Jan\\Pictures',
  videos: 'C:\\Users\\Jan\\Videos',
  music: 'C:\\Users\\Jan\\Music',
  onedrive: '',
};

test('pliki z danymi logowania są zablokowane', () => {
  for (const blocked of [
    'C:\\Users\\Jan\\.ssh\\id_rsa',
    'C:/Users/Jan/.ssh/config',
    'C:\\Users\\Jan\\AppData\\Local\\Google\\Chrome\\User Data\\Default\\Login Data',
    'C:\\Users\\Jan\\Documents\\hasla.kdbx',
    'C:\\Users\\Jan\\certyfikat.PFX',
    'D:\\projekt\\.env',
    'D:\\projekt\\.env.production',
    'C:\\Users\\Jan\\AppData\\Roaming\\Nexus Desktop\\klucz-urzadzenia.bin',
    'C:\\Windows\\System32\\config\\SAM',
  ]) {
    assert.equal(isSensitivePath(blocked), true, blocked);
  }
  for (const allowed of ['C:\\Users\\Jan\\Documents\\umowa.pdf', 'D:\\Zdjęcia\\wakacje.jpg', 'C:\\Users\\Jan\\envy.txt']) {
    assert.equal(isSensitivePath(allowed), false, allowed);
  }
});

test('historia poleceń, token GitHub CLI, .gitconfig i kopie rejestru są zablokowane', () => {
  for (const blocked of [
    'C:\\Users\\Jan\\AppData\\Roaming\\Microsoft\\Windows\\PowerShell\\PSReadLine\\ConsoleHost_history.txt',
    'C:\\Users\\Jan\\inny\\PSReadLine\\cokolwiek.txt',
    'C:\\Users\\Jan\\bufor\\ConsoleHost_history.txt',
    'C:\\Users\\Jan\\.config\\gh\\hosts.yml',
    'C:/Users/Jan/.config/gh/config.yml',
    'C:\\Users\\Jan\\.gitconfig',
    'C:\\Windows\\repair\\SAM',
  ]) {
    assert.equal(isSensitivePath(blocked), true, blocked);
  }
  // Szerokie „\.config\” nie jest blokowane (fałszywe alarmy).
  for (const allowed of ['C:\\Users\\Jan\\.config\\inne\\plik.txt', 'C:\\Users\\Jan\\Documents\\gitconfig.txt']) {
    assert.equal(isSensitivePath(allowed), false, allowed);
  }
});

test('krótkie nazwy 8.3 w członach ścieżki', () => {
  for (const alias of ['C:\\Users\\Jan\\SSH~1\\config', 'C:/Users/Jan/USERDA~1/x', 'C:\\Users\\Jan\\ID_ED2~1']) {
    assert.equal(hasShortNameAlias(alias), true, alias);
  }
  for (const zwykla of ['C:\\Users\\Jan\\Documents\\umowa.pdf', '~\\Documents', 'C:\\projekt\\a~b.txt']) {
    assert.equal(hasShortNameAlias(zwykla), false, zwykla);
  }
});

test('katalogi po nazwie i ścieżce', () => {
  const all = resolveFolders([], KNOWN);
  assert.deepEqual(all.errors, []);
  assert.ok(all.roots.includes('C:\\Users\\Jan\\OneDrive\\Pulpit'));
  assert.equal(all.roots.length, 6);
  const picked = resolveFolders(['Dokumenty', 'D:\\Faktury', 'względna', 'C:\\Users\\Jan\\.ssh', 'Nieznany'], KNOWN);
  assert.deepEqual(picked.roots, ['C:\\Users\\Jan\\Documents', 'D:\\Faktury']);
  assert.equal(picked.errors.length, 3);
});

test('ścieżki sieciowe i urządzeń są odrzucane (wyciek skrótu NTLM)', () => {
  for (const network of ['\\\\198.51.100.7\\udzial', '//serwer/udzial', '\\\\?\\UNC\\serwer\\x', '\\\\.\\pipe\\x']) {
    assert.equal(isNetworkPath(network), true, network);
  }
  assert.equal(isNetworkPath('C:\\Users\\Jan\\Documents'), false);
  const picked = resolveFolders(['\\\\198.51.100.7\\udzial', 'Dokumenty'], KNOWN);
  assert.deepEqual(picked.roots, ['C:\\Users\\Jan\\Documents']);
  assert.match(picked.errors[0], /inny komputer/);
});

test('dopasowanie nazw i rozszerzeń', () => {
  assert.equal(nameMatcher('faktura*2026*.pdf')('Faktura_03_2026_Łódź.PDF'), true);
  assert.equal(nameMatcher('faktura*2026*.pdf')('faktura_2025.pdf'), false);
  assert.equal(nameMatcher('ŁÓDŹ')('raport-łódź.docx'), true);
  assert.equal(nameMatcher('')('cokolwiek'), true);
  assert.equal(nameMatcher('a?c')('abc'), true);
  assert.deepEqual([...normalizeExtensions(['PDF', '.docx', ' '])], ['.pdf', '.docx']);
  assert.equal(shouldSkipDir('node_modules'), true);
  assert.equal(shouldSkipDir('AppData'), true);
  assert.equal(shouldSkipDir('Faktury'), false);
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
