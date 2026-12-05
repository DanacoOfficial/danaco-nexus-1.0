// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/webui/preview/most-demo.ts
// Responsibility:   Implements most-demo.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import {
  BridgeError,
  type ActiveFile,
  type BrowserBridge,
  type Collection,
  type DarkVariant,
  type DefaultBrowserState,
  type Layout,
  type PageContent,
  type ProfileKind,
  type ProtectionState,
  type ServiceConfig,
  type SyncStatus,
  type TopSite,
  type Workspace,
} from '../src/browser-bridge.js';
import { demoData, type DemoData, type Language } from './data-demo.js';

export interface PreviewOptions {
  lang: Language;
  variant: DarkVariant;
  signedIn: boolean;
  sync: SyncStatus;
  full: boolean;
  profileKind: ProfileKind;
}

const PAGE: PageContent = {
  title: 'Trip report',
  url: 'https://tatry.example.com/raport',
  text: 'Report text.',
};

/** Bridge with fixed demo data, so pages can be viewed outside the browser. */
export class PreviewBridge implements BrowserBridge {
  private readonly data: DemoData;
  private variant: DarkVariant;
  private layout: Layout = {
    sidePanelRight: true,
    railVisible: true,
    conversationCollapsed: false,
  };
  private protection: ProtectionState = {
    enabled: true,
    hosts: 48213,
    updated: Date.now() - 3 * 3600_000,
    google: false,
    googleAvailable: false,
  };
  private defaultBrowser: DefaultBrowserState = { isDefault: false, canSet: true };
  private kind: ProfileKind;
  private shortcuts: TopSite[] = [];
  private accountListeners: (() => void)[] = [];
  private ids = 100;

  constructor(private readonly options: PreviewOptions) {
    this.data = demoData(options.lang, options.full);
    this.variant = options.variant;
    this.kind = options.profileKind;
  }

  async getServiceConfig(): Promise<ServiceConfig> {
    return {
      issuer: 'https://nexus.preview',
      assistantApi: 'https://nexus.preview',
      cloudApi: 'https://nexus.preview',
      signedIn: this.options.signedIn,
      accountEmail: this.options.signedIn ? 'ala.kowalska@nexus.preview' : '',
      organization: this.kind === 'business' ? 'Danaco' : '',
      incognito: false,
      version: '154.0.8037.1004',
      updates: 'packages',
    };
  }
  async getAccessToken(): Promise<string> {
    return 'token-podgladu';
  }
  async getActivePageContent() {
    return PAGE;
  }
  async getActivePageFile(): Promise<ActiveFile> {
    throw new BridgeError('no_file', 'Preview');
  }
  async getOpenTabsContent() {
    return [PAGE];
  }
  async openUrl(url: string) {
    console.log('openUrl', url);
  }
  async startSignIn() {
    console.log('startSignIn');
  }
  async signOut() {
    console.log('signOut');
  }
  onAccountChanged(listener: () => void) {
    this.accountListeners.push(listener);
  }
  async listCollections() {
    return structuredClone(this.data.collections);
  }
  async createCollection(name: string): Promise<Collection> {
    const collection: Collection = { id: `c${++this.ids}`, name, items: [] };
    this.data.collections.push(collection);
    return structuredClone(collection);
  }
  async addToCollection(
    collectionId: string,
    item: { kind: 'page' | 'note'; title: string; url: string; text: string },
  ) {
    const collection = this.data.collections.find((c) => c.id === collectionId)!;
    collection.items.push({ id: `i${++this.ids}`, createdAt: new Date().toISOString(), ...item });
    return structuredClone(collection);
  }
  async removeFromCollection(collectionId: string, itemId: string) {
    const collection = this.data.collections.find((c) => c.id === collectionId)!;
    collection.items = collection.items.filter((item) => item.id !== itemId);
    return structuredClone(collection);
  }
  async deleteCollection(collectionId: string) {
    this.data.collections = this.data.collections.filter((c) => c.id !== collectionId);
  }
  async topSites() {
    return structuredClone(this.data.sites);
  }
  async search(text: string) {
    console.log('search', text);
  }
  async queryHistory(text: string) {
    return this.data.history.filter(
      (entry) => !text || `${entry.title} ${entry.url}`.includes(text),
    );
  }
  async deleteHistoryUrl(url: string) {
    this.data.history = this.data.history.filter((entry) => entry.url !== url);
  }
  async listWorkspaces() {
    return structuredClone(this.data.workspaces);
  }
  async saveWorkspace(name: string): Promise<Workspace> {
    const workspace: Workspace = {
      id: `w${++this.ids}`,
      name,
      updatedAt: new Date().toISOString(),
      tabs: [{ url: PAGE.url, title: PAGE.title, pinned: false }],
    };
    this.data.workspaces.push(workspace);
    return structuredClone(workspace);
  }
  async importWorkspace(name: string, tabs: Workspace['tabs']): Promise<Workspace> {
    const workspace: Workspace = {
      id: `w${++this.ids}`,
      name,
      updatedAt: new Date().toISOString(),
      tabs: structuredClone(tabs),
    };
    this.data.workspaces.push(workspace);
    return structuredClone(workspace);
  }
  async openWorkspace(id: string) {
    console.log('openWorkspace', id);
  }
  async renameWorkspace(id: string, name: string) {
    this.data.workspaces.find((w) => w.id === id)!.name = name;
  }
  async deleteWorkspace(id: string) {
    this.data.workspaces = this.data.workspaces.filter((w) => w.id !== id);
  }
  async getDarkVariant() {
    return this.variant;
  }
  async setDarkVariant(variant: DarkVariant) {
    this.variant = variant;
    return variant;
  }
  async listDownloads() {
    return [];
  }
  async readDownload(): Promise<string> {
    throw new BridgeError('unavailable', 'Preview');
  }
  async getLayout() {
    return { ...this.layout };
  }
  async setLayout(changes: Partial<Layout>) {
    this.layout = { ...this.layout, ...changes };
    return { ...this.layout };
  }
  async getProtection() {
    return { ...this.protection };
  }
  async setProtection(enabled: boolean) {
    this.protection = { ...this.protection, enabled };
    return { ...this.protection };
  }
  async setGoogleSafeBrowsing(on: boolean) {
    this.protection = { ...this.protection, google: on };
    return { ...this.protection };
  }
  async getDefaultBrowser() {
    return { ...this.defaultBrowser };
  }
  async makeDefaultBrowser() {
    this.defaultBrowser = { isDefault: true, canSet: true };
    return { ...this.defaultBrowser };
  }
  async getProfileKind() {
    return this.kind;
  }
  async setProfileKind(kind: ProfileKind) {
    this.kind = kind;
    return kind;
  }
  async getSyncStatus() {
    return this.options.sync;
  }
  async openPanel(module: string) {
    console.log('openPanel', module);
  }
  async listShortcuts() {
    return [...this.shortcuts];
  }
  async addShortcut(title: string, url: string) {
    this.shortcuts = [...this.shortcuts, { title, url }];
    return [...this.shortcuts];
  }
  async removeShortcut(url: string) {
    this.shortcuts = this.shortcuts.filter((shortcut) => shortcut.url !== url);
    return [...this.shortcuts];
  }
  async leaveWarning() {
    console.log('leaveWarning');
  }
  async proceedAnyway(url: string) {
    console.log('proceedAnyway', url);
  }
  async reportMistake(url: string) {
    console.log('reportMistake', url);
    return true;
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
