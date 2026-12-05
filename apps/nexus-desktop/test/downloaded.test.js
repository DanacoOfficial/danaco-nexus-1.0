// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-desktop/test/downloaded.test.js
// Responsibility:   Implements downloaded.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { OPEN, SHOW, downloadAction } = require('../src/downloaded');

test('pliki spoza listy dopuszczeń tylko w folderze', () => {
  for (const name of [
    'raport.docm', 'zestawienie.xlsm', 'prezentacja.pptm', 'panel.cpl', 'konsola.msc', 'skrot.scf', 'strona.url',
    'obraz.iso', 'dysk.img', 'program.jar', 'dodatek.xll', 'pomoc.chm', 'strona.html', 'strona.htm', 'grafika.svg',
    'dane.xml', 'x.pdf.exe', 'x.exe.', 'x.pdf ', 'plik-bez-rozszerzenia', '.pdf', 'instalator.msi', 'skrypt.ps1',
    'faktura\u202Efdp.exe', '',
  ]) {
    assert.equal(downloadAction(name), SHOW, name);
  }
});

test('dokumenty, obrazy, dźwięk i wideo otwierają się od razu', () => {
  for (const name of ['umowa.pdf', 'skan.PNG', 'notatka.txt', 'zdjecie.jpeg', 'lista.csv', 'nagranie.mp3', 'film.mp4', 'faktura_03.2026.pdf']) {
    assert.equal(downloadAction(name), OPEN, name);
  }
  assert.equal(downloadAction('C:\\Users\\Jan\\Downloads\\umowa (1).pdf'), OPEN);
});

test('formaty Office bez makr tylko za przełącznikiem (decyzja właściciela)', () => {
  for (const name of ['umowa.docx', 'tabela.xlsx', 'slajdy.pptx', 'tekst.odt', 'arkusz.ods', 'pokaz.odp']) {
    assert.equal(downloadAction(name), SHOW, name);
    assert.equal(downloadAction(name, { openOffice: true }), OPEN, name);
  }
  // Makra nigdy, także przy włączonym przełączniku.
  for (const name of ['raport.docm', 'zestawienie.xlsm', 'prezentacja.pptm']) {
    assert.equal(downloadAction(name, { openOffice: true }), SHOW, name);
  }
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
