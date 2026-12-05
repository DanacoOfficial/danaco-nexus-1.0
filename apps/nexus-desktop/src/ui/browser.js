// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-desktop/src/ui/browser.js
// Responsibility:   Implements browser.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use strict';
// Pasek warstwy strony (na przykład chmura) w oknie Nexusa: powrót do aplikacji i nawigacja.

const $ = (id) => document.getElementById(id);
const act = (action) => window.nexus.invoke('overlay:action', action);

$('close').addEventListener('click', () => act('close'));
$('back').addEventListener('click', () => act('back'));
$('reload').addEventListener('click', () => act('reload'));
$('external').addEventListener('click', () => act('external'));
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') act('close');
});
window.nexus.on('overlay:page', (page) => {
  $('title').textContent = page.title || page.url || '';
  $('title').title = page.url || '';
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
