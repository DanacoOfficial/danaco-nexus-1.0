// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-desktop/src/downloaded.js
// Responsibility:   Implements downloaded.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use strict';
// Plik pobrany z Nexusa: otworzyć od razu w domyślnym programie czy tylko pokazać w folderze.
//
// Otwiera się wyłącznie to, co jest na liście dopuszczeń — dokumenty, obrazy, dźwięk i wideo
// bez kodu wykonywalnego. Lista zakazów przepuszczałaby wszystko, czego nie przewidziała:
// makra Office (.docm, .xlsm), aplety panelu sterowania (.cpl), konsole (.msc), skróty (.url,
// .scf), obrazy dysków (.iso, .img), archiwa Javy, pomoc CHM, a także .html i .svg, które
// przeglądarka wykonuje jak stronę. Wszystko spoza listy, plik bez
// rozszerzenia i nazwa z kropką albo spacją na końcu (Windows je obcina: „x.exe.” to „x.exe”)
// tylko pokazujemy w folderze.

const path = require('node:path');

const SAFE_TO_OPEN = new Set([
  '.pdf', '.png', '.jpg', '.jpeg', '.gif', '.webp', '.bmp', '.txt', '.md', '.csv',
  '.mp3', '.wav', '.ogg', '.m4a', '.mp4', '.webm', '.mov',
]);
// Formaty biurowe bez makr. Czy otwierać je automatycznie, rozstrzyga właściciel (decyzja właściciela);
// do tego czasu przełącznik `openOfficeDownloads` jest wyłączony, a pliki pokazujemy w folderze.
const OFFICE_WITHOUT_MACROS = new Set(['.docx', '.xlsx', '.pptx', '.odt', '.ods', '.odp']);

const OPEN = 'otworz';
const SHOW = 'pokaz';

/**
 * Co zrobić z pobranym plikiem.
 * @param {string} fileName nazwa albo ścieżka pliku
 * @param {{openOffice?: boolean}} [options] openOffice — otwierać formaty Office bez makr
 * @returns {'otworz'|'pokaz'}
 */
function downloadAction(fileName, options = {}) {
  const name = path.win32.basename(String(fileName || ''));
  if (!name || /[.\s]$/.test(name)) return SHOW;
  const extension = path.win32.extname(name).toLowerCase();
  if (!extension) return SHOW;
  if (SAFE_TO_OPEN.has(extension)) return OPEN;
  if (options.openOffice === true && OFFICE_WITHOUT_MACROS.has(extension)) return OPEN;
  return SHOW;
}

module.exports = { OFFICE_WITHOUT_MACROS, OPEN, SAFE_TO_OPEN, SHOW, downloadAction };

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
