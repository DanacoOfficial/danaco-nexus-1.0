// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-desktop/src/ui/toolbar.js
// Responsibility:   Implements toolbar.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use strict';
// Pasek narzędzi panelu: akcje wykonuje proces główny (kanał panel:action).

const pin = document.querySelector('[data-action="pin"]');

for (const button of document.querySelectorAll('[data-action]')) {
  button.addEventListener('click', async () => {
    const action = button.dataset.action;
    button.disabled = true;
    try {
      await window.nexus.invoke('panel:action', action);
    } finally {
      button.disabled = false;
    }
  });
}

window.nexus.on('panel:state', (state) => {
  pin.setAttribute('aria-pressed', state.pinned ? 'true' : 'false');
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') window.nexus.invoke('panel:action', 'hide');
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
