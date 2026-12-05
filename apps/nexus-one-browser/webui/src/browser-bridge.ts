// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/webui/src/browser-bridge.ts
// Responsibility:   Implements browser-bridge.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
/**
 * Channel between Nexus WebUI pages and the browser process (ADR-0026): `chrome.send` requests
 * answered through `cr.webUIResponse`, the protocol of WebUIMessageHandler::ResolveJavascriptCallback.
 */

export interface ServiceConfig {
  /** Danaco Nexus (OIDC issuer and web app); the Nexus API lives on the same origin. */
  issuer: string;
  assistantApi: string;
  cloudApi: string;
  /** Whether a Nexus account is signed in to this profile. */
  signedIn: boolean;
  /** E-mail of the signed-in account; empty when signed out. */
  accountEmail: string;
  /** Organisation managing the profile through Nexus profile policies; empty without one. */
  organization: string;
  /** The page belongs to an incognito window: conversations are always incognito. */
  incognito: boolean;
  /** Version of the browser, for example 154.0.8037.1004. */
  version: string;
  /** How the browser is updated: with the system's packages (Linux) or by its own updater (Windows). */
  updates: 'packages' | 'updater';
}

export interface PageContent {
  title: string;
  url: string;
  text: string;
  mimeType?: string;
}

export interface ActiveFile {
  name: string;
  mimeType: string;
  /** Contents as base64. */
  data: string;
}

export interface Note {
  id: string;
  collectionId: string;
  title: string;
  text: string;
  url: string;
  createdAt: string;
}

export interface Collection {
  id: string;
  name: string;
  items: {
    id: string;
    kind: 'page' | 'note';
    title: string;
    url: string;
    text: string;
    createdAt: string;
  }[];
}

export interface Workspace {
  id: string;
  name: string;
  updatedAt: string;
  tabs: { url: string; title: string; pinned: boolean }[];
}

export interface HistoryEntry {
  title: string;
  url: string;
  /** ISO 8601. */
  lastVisit: string;
}

export interface TopSite {
  title: string;
  url: string;
}

export interface DownloadEntry {
  id: string;
  name: string;
  mimeType: string;
  size: number;
}

export type Audience = 'assistant' | 'cloud';

export type DarkVariant = 'dark' | 'amoled' | 'midnight';

export type ProfileKind = 'personal' | 'business' | 'family';

/** Modules of the side panel (module bar, ADR-0042). */
export type PanelModule = 'assistant' | 'cloud' | 'collections' | 'notes' | 'history';

/** State of Chromium Sync with the Nexus account. */
export type SyncStatus = 'off' | 'starting' | 'active' | 'paused' | 'error';

/** Window layout chosen in Nexus settings (ADR-0042). */
export interface Layout {
  /** Side panel (assistant) and module rail on the right; false puts them on the left. */
  sidePanelRight: boolean;
  railVisible: boolean;
  /** The new tab conversation shows only the field until expanded. */
  conversationCollapsed: boolean;
}

/** Protection against dangerous sites from open threat lists (ADR-0044). */
export interface ProtectionState {
  enabled: boolean;
  /** Hosts on the list in use. */
  hosts: number;
  /** Milliseconds since the Unix epoch of the last download; 0 before the first. */
  updated: number;
  /** Google Safe Browsing on top of the open lists (the user's choice, ADR-0040). */
  google: boolean;
  /** The build has a Google API key, without which Safe Browsing cannot work. */
  googleAvailable: boolean;
}

export interface DefaultBrowserState {
  isDefault: boolean;
  /** False when the platform or a policy does not allow changing the default browser. */
  canSet: boolean;
}

/** Operations the browser offers to Nexus pages; tests provide their own implementation. */
export interface BrowserBridge {
  getServiceConfig(): Promise<ServiceConfig>;
  /** OAuth access token of the signed-in Nexus account for one service. */
  /** Token of the Nexus account; `rejected` is a token a service refused (401). */
  getAccessToken(audience: Audience, rejected?: string): Promise<string>;
  /** Text of the active tab; only called on an explicit user action (PRD AI-05). */
  getActivePageContent(): Promise<PageContent>;
  getActivePageFile(): Promise<ActiveFile>;
  /** Web pages open in the window, in tab order; texts share one size budget. */
  getOpenTabsContent(): Promise<PageContent[]>;
  openUrl(url: string): Promise<void>;
  startSignIn(): Promise<void>;
  signOut(): Promise<void>;
  /** Calls `listener` whenever the Nexus account signs in or out (in any tab). */
  onAccountChanged(listener: () => void): void;
  listCollections(): Promise<Collection[]>;
  createCollection(name: string): Promise<Collection>;
  addToCollection(
    collectionId: string,
    item: { kind: 'page' | 'note'; title: string; url: string; text: string },
  ): Promise<Collection>;
  removeFromCollection(collectionId: string, itemId: string): Promise<Collection>;
  deleteCollection(collectionId: string): Promise<void>;
  /** Most visited sites of the profile (new tab page). */
  topSites(): Promise<TopSite[]>;
  /** Searches `text` with the default search engine in the current tab. */
  search(text: string): Promise<void>;
  /** Browsing history matching `text` (all when empty), newest first. */
  queryHistory(text: string): Promise<HistoryEntry[]>;
  deleteHistoryUrl(url: string): Promise<void>;
  listWorkspaces(): Promise<Workspace[]>;
  /** Saves the tabs of the current window under `name` (replaces a workspace of that name). */
  saveWorkspace(name: string): Promise<Workspace>;
  /** Restores a workspace from a profile backup; keeps web pages only, replaces one of that name. */
  importWorkspace(name: string, tabs: Workspace['tabs']): Promise<Workspace>;
  /** Opens the workspace's tabs in a new window. */
  openWorkspace(id: string): Promise<void>;
  renameWorkspace(id: string, name: string): Promise<void>;
  deleteWorkspace(id: string): Promise<void>;
  /** Dark theme variant of the browser frame (Nexus theme pref). */
  getDarkVariant(): Promise<DarkVariant>;
  setDarkVariant(variant: DarkVariant): Promise<DarkVariant>;
  /** Completed downloads still on disk, newest first. */
  listDownloads(): Promise<DownloadEntry[]>;
  /** Contents of a download as base64 (up to 64 MB, ADR-0032). */
  readDownload(id: string): Promise<string>;
  getLayout(): Promise<Layout>;
  /** Changes the given layout fields and returns the whole layout. */
  setLayout(changes: Partial<Layout>): Promise<Layout>;
  getProtection(): Promise<ProtectionState>;
  setProtection(enabled: boolean): Promise<ProtectionState>;
  /** Turns Google Safe Browsing on or off; rejected without a Google API key. */
  setGoogleSafeBrowsing(on: boolean): Promise<ProtectionState>;
  getDefaultBrowser(): Promise<DefaultBrowserState>;
  /** Asks the system to make Nexus One the default browser (Windows opens its settings). */
  makeDefaultBrowser(): Promise<DefaultBrowserState>;
  /** Kind of this profile (ADR-0028). */
  getProfileKind(): Promise<ProfileKind>;
  /** Chooses the kind of a personal profile; managed profiles reject with `profile_locked`. */
  setProfileKind(kind: ProfileKind): Promise<ProfileKind>;
  /** State of Sync, shown on the new tab. */
  getSyncStatus(): Promise<SyncStatus>;
  /** Opens a module of the side panel in the page's window. */
  openPanel(module: PanelModule): Promise<void>;
  /** Shortcuts the user added on the new tab page, in the order added. */
  listShortcuts(): Promise<TopSite[]>;
  /** Adds (or renames) a shortcut; returns all shortcuts. Rejected beyond 12. */
  addShortcut(title: string, url: string): Promise<TopSite[]>;
  removeShortcut(url: string): Promise<TopSite[]>;
  leaveWarning(): Promise<void>;
  proceedAnyway(url: string): Promise<void>;
  reportMistake(url: string): Promise<boolean>;
}

interface WebUIResponseTarget {
  webUIResponse(id: string, success: boolean, response: unknown): void;
  /** WebUIMessageHandler::FireWebUIListener. */
  webUIListenerCallback?(event: string, ...args: unknown[]): void;
}

declare global {
  var cr: WebUIResponseTarget | undefined;
  var chrome: { send?: (message: string, args: unknown[]) => void } | undefined;
}

export class BridgeError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'BridgeError';
  }
}

/** Implementation over chrome.send; one pending promise per callback id. */
export class ChromeBridge implements BrowserBridge {
  private next = 0;
  private readonly listeners = new Map<string, (() => void)[]>();
  private readonly pending = new Map<
    string,
    { resolve: (value: unknown) => void; reject: (error: Error) => void }
  >();

  constructor(private readonly target: typeof globalThis = globalThis) {
    const existing = target.cr;
    target.cr = {
      ...existing,
      webUIListenerCallback: (event) => {
        for (const listener of this.listeners.get(event) ?? []) listener();
      },
      webUIResponse: (id, success, response) => {
        const entry = this.pending.get(id);
        // Answers to someone else's requests (another bridge, a test) go on to them.
        if (!entry) return existing?.webUIResponse(id, success, response);
        this.pending.delete(id);
        if (success) entry.resolve(response);
        else {
          const failure = (response ?? {}) as { code?: string; message?: string };
          entry.reject(
            new BridgeError(failure.code ?? 'failed', failure.message ?? 'Request failed'),
          );
        }
      },
    };
  }

  private send<T>(message: string, ...args: unknown[]): Promise<T> {
    const send = this.target.chrome?.send;
    if (!send) return Promise.reject(new BridgeError('unavailable', 'Not running in the browser'));
    const id = `${message}_${++this.next}`;
    return new Promise<T>((resolve, reject) => {
      this.pending.set(id, { resolve: resolve as (value: unknown) => void, reject });
      send(message, [id, ...args]);
    });
  }

  getServiceConfig() {
    return this.send<ServiceConfig>('getServiceConfig');
  }
  getAccessToken(audience: Audience, rejected?: string) {
    return rejected === undefined
      ? this.send<string>('getAccessToken', audience)
      : this.send<string>('getAccessToken', audience, rejected);
  }
  getActivePageFile() {
    return this.send<ActiveFile>('getActivePageFile');
  }
  getActivePageContent() {
    return this.send<PageContent>('getActivePageContent');
  }
  getOpenTabsContent() {
    return this.send<PageContent[]>('getOpenTabsContent');
  }
  openUrl(url: string) {
    return this.send<undefined>('openUrl', url);
  }
  startSignIn() {
    return this.send<undefined>('startSignIn');
  }
  signOut() {
    return this.send<undefined>('signOut');
  }
  onAccountChanged(listener: () => void) {
    this.listeners.set('account-changed', [
      ...(this.listeners.get('account-changed') ?? []),
      listener,
    ]);
  }
  listCollections() {
    return this.send<Collection[]>('listCollections');
  }
  createCollection(name: string) {
    return this.send<Collection>('createCollection', name);
  }
  addToCollection(
    collectionId: string,
    item: { kind: 'page' | 'note'; title: string; url: string; text: string },
  ) {
    return this.send<Collection>('addToCollection', collectionId, item);
  }
  removeFromCollection(collectionId: string, itemId: string) {
    return this.send<Collection>('removeFromCollection', collectionId, itemId);
  }
  deleteCollection(collectionId: string) {
    return this.send<undefined>('deleteCollection', collectionId);
  }
  topSites() {
    return this.send<TopSite[]>('topSites');
  }
  search(text: string) {
    return this.send<undefined>('search', text);
  }
  queryHistory(text: string) {
    return this.send<HistoryEntry[]>('queryHistory', text);
  }
  deleteHistoryUrl(url: string) {
    return this.send<undefined>('deleteHistoryUrl', url);
  }
  listWorkspaces() {
    return this.send<Workspace[]>('listWorkspaces');
  }
  saveWorkspace(name: string) {
    return this.send<Workspace>('saveWorkspace', name);
  }
  importWorkspace(name: string, tabs: Workspace['tabs']) {
    return this.send<Workspace>('importWorkspace', name, tabs);
  }
  openWorkspace(id: string) {
    return this.send<undefined>('openWorkspace', id);
  }
  renameWorkspace(id: string, name: string) {
    return this.send<undefined>('renameWorkspace', id, name);
  }
  deleteWorkspace(id: string) {
    return this.send<undefined>('deleteWorkspace', id);
  }
  getLayout() {
    return this.send<Layout>('getLayout');
  }

  setLayout(changes: Partial<Layout>) {
    return this.send<Layout>('setLayout', changes);
  }

  getProtection() {
    return this.send<ProtectionState>('getProtection');
  }

  setProtection(enabled: boolean) {
    return this.send<ProtectionState>('setProtection', enabled);
  }
  setGoogleSafeBrowsing(on: boolean) {
    return this.send<ProtectionState>('setGoogleSafeBrowsing', on);
  }

  getDefaultBrowser() {
    return this.send<DefaultBrowserState>('getDefaultBrowser');
  }

  makeDefaultBrowser() {
    return this.send<DefaultBrowserState>('makeDefaultBrowser');
  }

  getDarkVariant() {
    return this.send<DarkVariant>('getDarkVariant');
  }
  setDarkVariant(variant: DarkVariant) {
    return this.send<DarkVariant>('setDarkVariant', variant);
  }
  listDownloads() {
    return this.send<DownloadEntry[]>('listDownloads');
  }
  readDownload(id: string) {
    return this.send<string>('readDownload', id);
  }
  getProfileKind() {
    return this.send<ProfileKind>('getProfileKind');
  }
  setProfileKind(kind: ProfileKind) {
    return this.send<ProfileKind>('setProfileKind', kind);
  }
  getSyncStatus() {
    return this.send<SyncStatus>('getSyncStatus');
  }
  openPanel(module: PanelModule) {
    return this.send<undefined>('openPanel', module);
  }
  listShortcuts() {
    return this.send<TopSite[]>('listShortcuts');
  }
  addShortcut(title: string, url: string) {
    return this.send<TopSite[]>('addShortcut', title, url);
  }
  removeShortcut(url: string) {
    return this.send<TopSite[]>('removeShortcut', url);
  }
  leaveWarning() {
    return this.send<undefined>('warningBack');
  }
  proceedAnyway(url: string) {
    return this.send<undefined>('warningProceed', url);
  }
  reportMistake(url: string) {
    return this.send<boolean>('warningReport', url);
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
