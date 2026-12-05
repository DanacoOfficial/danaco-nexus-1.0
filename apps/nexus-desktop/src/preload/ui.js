// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-desktop/src/preload/ui.js
// Responsibility:   Implements ui.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use strict';
// Preload lokalnych stron aplikacji (pasek panelu, języczek, ustawienia, zgoda, pasek strony):
// wąskie API z listą dozwolonych kanałów IPC.

const { contextBridge, ipcRenderer } = require('electron');

const INVOKE = new Set([
  'confirm:get',
  'confirm:answer',
  'settings:get',
  'settings:save',
  'device:connect',
  'device:set-key',
  'device:clear',
  'panel:action',
  'tab:hover',
  'overlay:action',
]);
const EVENTS = new Set(['panel:state', 'agent:status', 'overlay:page']);

contextBridge.exposeInMainWorld('nexus', {
  invoke(channel, ...args) {
    if (!INVOKE.has(channel)) return Promise.reject(new Error(`Niedozwolony kanał: ${channel}`));
    return ipcRenderer.invoke(channel, ...args);
  },
  on(channel, callback) {
    if (!EVENTS.has(channel)) return;
    ipcRenderer.on(channel, (_event, payload) => callback(payload));
  },
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
