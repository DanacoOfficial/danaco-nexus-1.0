// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-desktop/src/main.js
// Responsibility:   Implements main.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
'use strict';
// Nexus Desktop – proces główny: jedno okno Nexusa (ustawienia, zgody i strony Nexusa jako
// warstwy w tym oknie), zasobnik, wysuwany panel, skróty, lokalny agent komputera
// (narzędzia pc_*) i tryb testu uruchomienia (--smoke-test).

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const electron = require('electron');
const { Config, normalizeServerUrl, siteHostname } = require('./config');
const { Logger } = require('./logger');
const { WindowHelper } = require('./powershell');
const { PanelController } = require('./panel');
const { ConfirmManager } = require('./confirm');
const { OverlayHost } = require('./overlay');
const { OPEN, downloadAction } = require('./downloaded');
const { PcTools } = require('./agent/tools');
const { AgentConnection } = require('./agent/connection');
const { Aktualizacje } = require('./updates');
const { sprawdzWersje } = require('./version');

const { app, BrowserWindow, Menu, Notification, Tray, dialog, globalShortcut, ipcMain, nativeImage, net, screen, session, shell } = electron;

const SMOKE = process.argv.includes('--smoke-test');
const START_HIDDEN = process.argv.includes('--ukryty');
const PARTITION = 'persist:nexus';
const ASSETS = path.join(__dirname, '..', 'assets');
const ICON = path.join(ASSETS, 'icon.png');
const UI_PRELOAD = path.join(__dirname, 'preload', 'ui.js');
const PANEL_PRELOAD = path.join(__dirname, 'preload', 'panel.js');
const ALLOWED_PERMISSIONS = new Set(['media', 'notifications', 'clipboard-sanitized-write', 'fullscreen', 'speaker-selection']);

// Test uruchomienia działa na świeżym, pustym profilu (bez kluczy i sesji użytkownika).
if (SMOKE) app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'nexus-desktop-test-')));
app.setAppUserModelId('pl.danaco.nexus.desktop');

const state = {
  quitting: false,
  config: null,
  log: null,
  helper: null,
  panel: null,
  confirm: null,
  tools: null,
  agent: null,
  tray: null,
  mainWindow: null,
  overlay: null,
  aktualizacje: null,
  trayHintShown: false,
};

// --- adresy i bezpieczeństwo treści zdalnych ---

function serverUrl() {
  return state.config.get('serverUrl');
}

/** Adres z tej samej witryny co serwer Nexusa: domena główna (Nexus Home) i poddomeny, na przykład chmura. */
function sameSite(url) {
  try {
    const target = new URL(url);
    const base = new URL(serverUrl());
    const site = siteHostname(base.hostname);
    return target.protocol === base.protocol && (target.hostname === site || target.hostname.endsWith(`.${site}`));
  } catch {
    return false;
  }
}

function openExternal(url) {
  if (/^(https?:|mailto:)/i.test(String(url))) shell.openExternal(url);
}

function guardContents(contents) {
  contents.on('will-navigate', (event, url) => {
    if (!sameSite(url)) {
      event.preventDefault();
      openExternal(url);
    }
  });
  contents.setWindowOpenHandler(({ url }) => {
    // Nic nie otwiera nowych okien: pliki trafiają do Pobranych, strony Nexusa – do warstwy okna.
    if (sameSite(url)) openInApp(url);
    else openExternal(url);
    return { action: 'deny' };
  });
}

/** Adres z Nexusa otwierany „w nowej karcie”: plik (API) albo strona (na przykład chmura). */
function openInApp(url) {
  const { pathname } = new URL(url);
  if (/^\/(api|pobierz)\//.test(pathname)) {
    showMain();
    state.mainWindow.webContents.downloadURL(url);
    return;
  }
  showMain();
  state.overlay.openUrl(url);
}

function uniquePath(directory, name) {
  const safe = (name || 'plik').replace(/[<>:"/\\|?*\x00-\x1f]/g, '_');
  const { name: stem, ext } = path.parse(safe);
  let candidate = path.join(directory, safe);
  for (let index = 1; fs.existsSync(candidate); index += 1) candidate = path.join(directory, `${stem} (${index})${ext}`);
  return candidate;
}

/**
 * Pobrane pliki: zapis w folderze Pobrane bez pytania; otwarcie w domyślnym programie tylko
 * z listy dopuszczeń (src/downloaded.js), inne pliki pokazujemy w folderze z powiadomieniem.
 */
function handleDownloads(nexusSession) {
  nexusSession.on('will-download', (_event, item) => {
    const target = uniquePath(app.getPath('downloads'), item.getFilename());
    item.setSavePath(target);
    item.once('done', (_doneEvent, result) => {
      if (result !== 'completed') {
        if (result !== 'cancelled' && Notification.isSupported()) new Notification({ title: 'Nexus', body: `Nie udało się pobrać: ${path.basename(target)}` }).show();
        return;
      }
      state.log.info('Pobrano plik', { name: path.basename(target) });
      if (downloadAction(target, { openOffice: state.config.get('openOfficeDownloads') === true }) === OPEN) {
        shell.openPath(target).then((error) => error && shell.showItemInFolder(target));
        return;
      }
      shell.showItemInFolder(target);
      if (Notification.isSupported()) {
        new Notification({
          title: 'Nexus',
          body: `Pobrano ${path.basename(target)}. Ze względów bezpieczeństwa nie otwieramy go automatycznie — plik jest w folderze Pobrane.`,
        }).show();
      }
    });
  });
}

function configureSession() {
  const nexusSession = session.fromPartition(PARTITION);
  nexusSession.setPermissionRequestHandler((contents, permission, callback, details) => {
    callback(ALLOWED_PERMISSIONS.has(permission) && sameSite(details.requestingUrl || contents.getURL()));
  });
  nexusSession.setPermissionCheckHandler((_contents, permission, origin) => ALLOWED_PERMISSIONS.has(permission) && sameSite(origin));
  handleDownloads(nexusSession);
  return nexusSession;
}

// --- okno główne ---

function visibleBounds(saved) {
  if (!saved || !saved.width || !saved.height) return {};
  const onScreen = screen.getAllDisplays().some((display) => {
    const area = display.workArea;
    return saved.x < area.x + area.width - 80 && saved.x + saved.width > area.x + 80 && saved.y >= area.y - 10 && saved.y < area.y + area.height - 80;
  });
  return onScreen ? { x: saved.x, y: saved.y, width: saved.width, height: saved.height } : { width: saved.width, height: saved.height };
}

function createMainWindow(show) {
  const saved = state.config.get('window');
  const window = new BrowserWindow({
    width: 1280,
    height: 860,
    ...visibleBounds(saved),
    minWidth: 420,
    minHeight: 480,
    show: false,
    title: 'Nexus',
    icon: ICON,
    backgroundColor: '#0D0F17',
    autoHideMenuBar: true,
    webPreferences: { partition: PARTITION, contextIsolation: true, sandbox: true, spellcheck: true },
  });
  window.setMenu(null);
  guardContents(window.webContents);
  let saveTimer = null;
  const remember = () => {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      if (window.isDestroyed() || window.isMinimized()) return;
      const bounds = window.getNormalBounds();
      state.config.update({ window: { ...bounds, maximized: window.isMaximized() } });
    }, 500);
  };
  window.on('resize', remember);
  window.on('move', remember);
  window.on('maximize', remember);
  window.on('unmaximize', remember);
  // Przycisk „wstecz” myszy / klawiatury: najpierw warstwa strony, potem Nexus.
  window.on('app-command', (_event, command) => {
    if (command !== 'browser-backward') return;
    if (state.overlay.kind === 'strona') state.overlay.navigate('back');
    else if (window.webContents.navigationHistory.canGoBack()) window.webContents.navigationHistory.goBack();
  });
  window.on('close', (event) => {
    if (state.quitting) return;
    event.preventDefault();
    window.hide();
    if (!state.trayHintShown && Notification.isSupported()) {
      state.trayHintShown = true;
      new Notification({ title: 'Nexus działa w tle', body: 'Panel otworzysz skrótem lub języczkiem przy prawej krawędzi ekranu. Zamknięcie: menu ikony w zasobniku.' }).show();
    }
  });
  window.once('ready-to-show', () => {
    if (saved && saved.maximized) window.maximize();
    if (show) window.show();
  });
  window.loadURL(serverUrl());
  state.mainWindow = window;
  return window;
}

function showMain() {
  if (!state.mainWindow || state.mainWindow.isDestroyed()) createMainWindow(true);
  const window = state.mainWindow;
  if (window.isMinimized()) window.restore();
  window.show();
  window.focus();
}

// --- warstwy okna: ustawienia i zgoda ---

/** Ustawienia w oknie Nexusa (warstwa); null, gdy okno czeka na zgodę na polecenie. */
function openSettings() {
  showMain();
  if (state.overlay.kind === 'ustawienia') {
    state.overlay.webContents.focus();
    return state.overlay.current.view;
  }
  return state.overlay.openPage('ustawienia', 'settings.html');
}

/** Zgoda na polecenie: okno Nexusa na wierzch (także nad panelem) z warstwą zgody. */
function showConfirm() {
  showMain();
  const window = state.mainWindow;
  window.setAlwaysOnTop(true, 'floating');
  window.flashFrame(true);
  const view = state.overlay.openPage('zgoda', 'confirm.html');
  return view ? view.webContents : null;
}

function closeConfirm(contents) {
  if (state.overlay.webContents === contents) state.overlay.close('zgoda');
  else if (!contents.isDestroyed()) contents.close();
  if (state.mainWindow && !state.mainWindow.isDestroyed()) {
    state.mainWindow.setAlwaysOnTop(false);
    state.mainWindow.flashFrame(false);
  }
}

function overlayAction(event, action) {
  const overlay = state.overlay;
  const own = overlay.owns(event.sender, 'ustawienia') || overlay.owns(event.sender, 'strona');
  if (!own) return;
  if (action === 'close') overlay.close();
  else if (action === 'external' && overlay.kind === 'strona') openExternal(overlay.webContents.getURL());
  else overlay.navigate(action);
}

function applyAutostart(enabled) {
  if (!app.isPackaged) {
    state.log.info('Autostart pominięty (aplikacja uruchomiona z kodu źródłowego).');
    return;
  }
  app.setLoginItemSettings({ openAtLogin: Boolean(enabled), path: process.execPath, args: ['--ukryty'] });
}

function registerShortcuts(values = state.config.values) {
  globalShortcut.unregisterAll();
  const errors = [];
  const bind = (accelerator, action, label) => {
    if (!accelerator) return;
    try {
      if (!globalShortcut.register(accelerator, action)) errors.push(`Skrót ${label} „${accelerator}” jest zajęty przez inny program.`);
    } catch {
      errors.push(`Skrót ${label} „${accelerator}” ma nieprawidłowy format.`);
    }
  };
  bind(values.shortcut, () => state.panel.toggle(), 'panelu');
  bind(values.screenShortcut, () => seeScreen(false), '„zobacz ekran”');
  return errors;
}

// --- klucz urządzenia z sesji okna ---

function requestJson(method, url, body) {
  return new Promise((resolve, reject) => {
    const request = net.request({ method, url, session: session.fromPartition(PARTITION), useSessionCookies: true });
    request.setHeader('Content-Type', 'application/json');
    request.setHeader('X-Nexus-Request', '1');
    const chunks = [];
    request.on('response', (response) => {
      response.on('data', (chunk) => chunks.push(chunk));
      response.on('end', () => {
        let json = null;
        try {
          json = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        } catch {
          json = null;
        }
        resolve({ status: response.statusCode, json });
      });
      response.on('error', reject);
    });
    request.on('error', reject);
    if (body) request.write(JSON.stringify(body));
    request.end();
  });
}

async function connectFromSession() {
  const name = `Nexus Desktop (${os.hostname()})`.slice(0, 100);
  let response;
  try {
    response = await requestJson('POST', `${serverUrl()}/api/devices`, { name, kind: 'desktop' });
  } catch (error) {
    return { ok: false, message: `Brak połączenia z Nexusem: ${error.message}` };
  }
  if (response.status === 401 || response.status === 403) {
    showMain();
    return { ok: false, message: 'Najpierw zaloguj się w oknie Nexusa (otwarte obok), potem kliknij „Połącz komputer” ponownie.' };
  }
  if (response.status !== 201 || !response.json || !response.json.token) {
    return { ok: false, message: `Serwer nie utworzył klucza (kod ${response.status}).` };
  }
  state.config.setDeviceKey(response.json.token);
  state.log.info('Utworzono klucz urządzenia z sesji okna', { name });
  restartAgent();
  return { ok: true, message: `Komputer połączony z Nexusem jako „${name}”.` };
}

// --- agent komputera ---

function restartAgent() {
  if (state.config.get('agentEnabled')) state.agent.restart();
  else state.agent.stop();
}

function updateTray() {
  if (!state.tray) return;
  const status = state.agent.status;
  const menu = Menu.buildFromTemplate([
    { label: 'Otwórz Nexusa', click: showMain },
    { label: `Panel boczny (${state.config.get('shortcut') || 'bez skrótu'})`, click: () => state.panel.toggle() },
    { label: 'Zobacz ekran w panelu', click: () => seeScreen(false) },
    { type: 'separator' },
    { label: `Agent komputera: ${status.message}`, enabled: false },
    { label: 'Ustawienia…', click: openSettings },
    {
      label: 'Uruchamiaj z Windows',
      type: 'checkbox',
      checked: Boolean(state.config.get('autostart')),
      click: (item) => {
        state.config.update({ autostart: item.checked });
        applyAutostart(item.checked);
      },
    },
    { type: 'separator' },
    {
      label: 'Zakończ',
      click: () => {
        state.quitting = true;
        app.quit();
      },
    },
  ]);
  state.tray.setContextMenu(menu);
  state.tray.setToolTip(`Nexus – ${status.message}`);
}

async function seeScreen(whole) {
  try {
    await state.panel.seeScreen(state.tools, whole);
  } catch (error) {
    state.log.warn('Zobacz ekran: błąd', { message: error.message });
    if (Notification.isSupported()) new Notification({ title: 'Nexus', body: `Nie udało się wykonać zrzutu: ${error.message}` }).show();
  }
}

// --- IPC ---

function fromLocalPage(event) {
  return event.senderFrame && event.senderFrame.url.startsWith('file://');
}

function registerIpc() {
  ipcMain.on('panel:message', (event, message) => {
    if (state.panel.content && event.sender === state.panel.content.webContents) state.panel.onPanelMessage(message);
  });
  const handle = (channel, handler) =>
    ipcMain.handle(channel, (event, ...args) => {
      if (!fromLocalPage(event)) throw new Error('Niedozwolone źródło żądania.');
      return handler(event, ...args);
    });
  handle('tab:hover', (_event, mode) => {
    if (mode === 'capture' || mode === 'release') return state.panel.setTabCapturesMouse(mode === 'capture');
    return mode === 'toggle' ? state.panel.toggle() : state.panel.show();
  });
  handle('panel:action', async (_event, action) => {
    const actions = {
      'see-window': () => seeScreen(false),
      'see-screen': () => seeScreen(true),
      pin: () => state.panel.setPinned(!state.panel.pinned),
      main: () => showMain(),
      reload: () => state.panel.reload(),
      settings: () => openSettings(),
      hide: () => state.panel.hide(),
    };
    if (actions[action]) await actions[action]();
  });
  handle('overlay:action', (event, action) => overlayAction(event, action));
  handle('confirm:get', (event) => state.confirm.details(event.sender.id));
  handle('confirm:answer', (event, accepted) => state.confirm.answer(event.sender.id, accepted === true));
  handle('settings:get', () => {
    const { window: _window, ...values } = state.config.values;
    return { version: app.getVersion(), values, hasDeviceKey: state.config.hasDeviceKey(), agentStatus: state.agent.status };
  });
  handle('settings:save', (_event, changes) => saveSettings(changes || {}));
  handle('device:connect', () => connectFromSession());
  handle('device:set-key', (_event, key) => {
    state.config.setDeviceKey(key);
    restartAgent();
    return { ok: true, message: 'Klucz zapisany – łączenie z Nexusem.' };
  });
  handle('device:clear', () => {
    state.config.clearDeviceKey();
    restartAgent();
    return { ok: true, message: 'Klucz usunięty z tego komputera. Cofnij go także na stronie „Urządzenia” w Nexusie.' };
  });
}

function saveSettings(changes) {
  const previous = { ...state.config.values };
  const next = { ...changes };
  if ('serverUrl' in next) {
    const normalized = normalizeServerUrl(next.serverUrl);
    if (!normalized) return { ok: false, message: 'Adres Nexusa musi zaczynać się od https://.' };
    next.serverUrl = normalized;
  }
  const errors = registerShortcuts({ ...previous, ...next });
  if (errors.length) {
    registerShortcuts(previous);
    return { ok: false, message: errors.join(' ') };
  }
  const values = state.config.update(next);
  if (values.autostart !== previous.autostart) applyAutostart(values.autostart);
  if (values.serverUrl !== previous.serverUrl) {
    if (state.mainWindow && !state.mainWindow.isDestroyed()) state.mainWindow.loadURL(values.serverUrl);
    state.panel.reload();
  }
  if (values.serverUrl !== previous.serverUrl || values.agentEnabled !== previous.agentEnabled) restartAgent();
  updateTray();
  return { ok: true, message: 'Zapisano.' };
}

// --- wersja minimalna i aktualizacje ---

async function checkMinimumVersion() {
  const result = await sprawdzWersje({ serverUrl: serverUrl(), version: app.getVersion() });
  if (!result || !result.wymagana_aktualizacja) return;
  state.log.warn('Wersja poniżej minimalnej', { version: app.getVersion(), minimum: result.wersja_minimalna });
  const { response } = await dialog.showMessageBox({
    type: 'warning',
    buttons: ['Pobierz aktualizację', 'Później'],
    defaultId: 0,
    cancelId: 1,
    title: 'Nexus Desktop',
    message: 'Ta wersja Nexus Desktop jest za stara dla serwera.',
    detail: result.komunikat,
  });
  if (response === 0) openExternal(new URL(result.adres_pobierania, serverUrl()).href);
}

async function offerUpdateInstall({ version }) {
  const { response } = await dialog.showMessageBox({
    type: 'info',
    buttons: ['Zainstaluj teraz', 'Przy zamknięciu aplikacji'],
    defaultId: 0,
    cancelId: 1,
    title: 'Nexus Desktop',
    message: `Pobrano nową wersję Nexus Desktop (${version}).`,
    detail: 'Instalacja zamknie aplikację i uruchomi ją ponownie. Bez niej wersja zainstaluje się przy zamknięciu.',
  });
  if (response === 0) {
    state.quitting = true;
    state.aktualizacje.installNow();
  }
}

// --- start ---

function initialize() {
  state.config = new Config(app.getPath('userData'), electron.safeStorage);
  state.log = new Logger(app.getPath('userData'));
  state.log.info('Start Nexus Desktop', { version: app.getVersion(), electron: process.versions.electron, smoke: SMOKE });
  state.helper = new WindowHelper(state.log);
  state.helper.start().catch((error) => state.log.warn('Proces pomocniczy', { message: error.message }));
  configureSession();
  state.overlay = new OverlayHost({
    electron,
    window: () => {
      if (!state.mainWindow || state.mainWindow.isDestroyed()) createMainWindow(true);
      return state.mainWindow;
    },
    preload: UI_PRELOAD,
    partition: PARTITION,
    guardContents,
  });
  state.confirm = new ConfirmManager({ host: { show: showConfirm, close: closeConfirm } });
  state.panel = new PanelController({
    electron,
    config: state.config,
    helper: state.helper,
    partition: PARTITION,
    uiPreload: UI_PRELOAD,
    panelPreload: PANEL_PRELOAD,
    log: state.log,
    openMain: showMain,
    openSettings,
    guardContents,
    isBusy: () => state.confirm.busy,
    quitting: () => state.quitting,
    deviceKey: () => state.config.deviceKey(),
  });
  state.tools = new PcTools({
    electron,
    config: state.config,
    confirm: state.confirm,
    log: state.log,
    lastExternalWindow: () => state.panel.rememberForeground(),
    hideOwnWindows: (hidden) => state.panel.setHiddenForCapture(hidden),
  });
  state.agent = new AgentConnection({
    serverUrl,
    deviceKey: () => state.config.deviceKey(),
    handle: (tool, args, signal) => state.tools.handle(tool, args, signal),
    version: app.getVersion(),
    log: state.log,
  });
  state.agent.on('status', (status) => {
    updateTray();
    if (state.overlay.kind === 'ustawienia') state.overlay.webContents.send('agent:status', status);
  });
  registerIpc();
}

function start() {
  initialize();
  state.tray = new Tray(nativeImage.createFromPath(path.join(ASSETS, 'tray.png')));
  state.tray.on('click', showMain);
  updateTray();
  state.panel.createTab();
  createMainWindow(!START_HIDDEN);
  const errors = registerShortcuts();
  if (errors.length && Notification.isSupported()) new Notification({ title: 'Nexus', body: errors.join(' ') }).show();
  if (state.config.get('agentEnabled')) state.agent.start();
  if (!state.config.hasDeviceKey() && !START_HIDDEN) setTimeout(openSettings, 1500);
  state.aktualizacje = new Aktualizacje({
    app,
    config: state.config,
    serverUrl,
    log: state.log,
    onDownloaded: offerUpdateInstall,
  });
  state.aktualizacje.start();
  checkMinimumVersion().catch((error) => state.log.warn('Sprawdzenie wersji minimalnej', { message: error.message }));
}

app.on('before-quit', () => {
  state.quitting = true;
});
app.on('will-quit', () => {
  globalShortcut.unregisterAll();
  if (state.agent) state.agent.stop();
  if (state.aktualizacje) state.aktualizacje.stop();
  if (state.helper) state.helper.stop();
});
app.on('window-all-closed', () => {
  // Aplikacja zostaje w zasobniku.
});

if (SMOKE) {
  app.whenReady().then(() => require('./smoke').run({ app, state, initialize, createMainWindow, openSettings, registerShortcuts }));
} else if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', showMain);
  app.whenReady().then(start);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
