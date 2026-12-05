// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/webui/test/support.ts
// Responsibility:   Implements support.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { vi } from 'vitest';
import {
  BridgeError,
  type ActiveFile,
  type BrowserBridge,
  type Collection,
  type DarkVariant,
  type DefaultBrowserState,
  type Layout,
  type DownloadEntry,
  type HistoryEntry,
  type PageContent,
  type ProfileKind,
  type PanelModule,
  type ProtectionState,
  type ServiceConfig,
  type SyncStatus,
  type TopSite,
  type Workspace,
} from '../src/browser-bridge.js';
import { setPageBridge } from '../src/page.js';

export const CONFIG: ServiceConfig = {
  issuer: 'https://nexus.test',
  assistantApi: 'https://nexus.test',
  cloudApi: 'https://nexus.test',
  signedIn: true,
  accountEmail: 'ala@nexus.test',
  organization: '',
  incognito: false,
  version: '154.0.8037.1004',
  updates: 'packages',
};

export const PAGE: PageContent = {
  title: 'Trip report',
  url: 'https://example.com/trip',
  text: 'We went to Kraków.',
};

/** In-memory browser side: service config, tokens, active page and collections. */
export class FakeBridge implements BrowserBridge {
  config: ServiceConfig = { ...CONFIG };
  collections: Collection[] = [];
  tokens = 0;
  page: PageContent = PAGE;
  failCollections = false;
  private ids = 0;
  readonly opened: string[] = [];
  signIns = 0;

  getServiceConfig = vi.fn(async () => this.config);
  private issued: Record<string, number> = {};
  /** Tokens are numbered per service, so one page's requests do not shift another's. */
  getAccessToken = vi.fn(async (audience: string) => {
    this.tokens += 1;
    this.issued[audience] = (this.issued[audience] ?? 0) + 1;
    return `${audience}-token-${this.issued[audience]}`;
  });
  getActivePageContent = vi.fn(async () => this.page);
  activeFile: ActiveFile | undefined;
  getActivePageFile = vi.fn(async () => {
    if (!this.activeFile) throw new BridgeError('no_file', 'No PDF');
    return this.activeFile;
  });
  openTabs: PageContent[] = [];
  getOpenTabsContent = vi.fn(async () => this.openTabs);
  openUrl = vi.fn(async (url: string) => {
    this.opened.push(url);
  });
  startSignIn = vi.fn(async () => {
    this.signIns += 1;
  });
  signOut = vi.fn(async () => {
    this.config = { ...this.config, signedIn: false, accountEmail: '' };
    this.accountChanged();
  });
  private accountListeners: (() => void)[] = [];
  onAccountChanged = vi.fn((listener: () => void) => {
    this.accountListeners.push(listener);
  });
  /** The browser finished a sign-in or sign-out. */
  accountChanged() {
    for (const listener of this.accountListeners) listener();
  }
  listCollections = vi.fn(async () => {
    if (this.failCollections) throw new Error('storage');
    return structuredClone(this.collections);
  });
  createCollection = vi.fn(async (name: string) => {
    const collection: Collection = { id: `c${++this.ids}`, name, items: [] };
    this.collections.push(collection);
    return structuredClone(collection);
  });
  addToCollection = vi.fn(
    async (
      collectionId: string,
      item: { kind: 'page' | 'note'; title: string; url: string; text: string },
    ) => {
      const collection = this.collections.find((c) => c.id === collectionId)!;
      collection.items.push({
        id: `i${++this.ids}`,
        createdAt: '2026-09-30T10:00:00.000Z',
        ...item,
      });
      return structuredClone(collection);
    },
  );
  removeFromCollection = vi.fn(async (collectionId: string, itemId: string) => {
    const collection = this.collections.find((c) => c.id === collectionId)!;
    collection.items = collection.items.filter((item) => item.id !== itemId);
    return structuredClone(collection);
  });
  deleteCollection = vi.fn(async (collectionId: string) => {
    this.collections = this.collections.filter((c) => c.id !== collectionId);
  });
  sites: TopSite[] = [];
  readonly searches: string[] = [];
  topSites = vi.fn(async () => structuredClone(this.sites));
  search = vi.fn(async (text: string) => {
    this.searches.push(text);
  });
  history: HistoryEntry[] = [];
  queryHistory = vi.fn(async (text: string) =>
    this.history.filter((entry) => !text || `${entry.title} ${entry.url}`.includes(text)),
  );
  deleteHistoryUrl = vi.fn(async (url: string) => {
    this.history = this.history.filter((entry) => entry.url !== url);
  });
  workspaces: Workspace[] = [];
  windowTabs: Workspace['tabs'] = [{ url: 'https://a.example/', title: 'A', pinned: false }];
  readonly openedWorkspaces: string[] = [];
  listWorkspaces = vi.fn(async () => structuredClone(this.workspaces));
  saveWorkspace = vi.fn(async (name: string) => {
    let workspace = this.workspaces.find((w) => w.name === name);
    if (!workspace) {
      workspace = { id: `w${++this.ids}`, name, updatedAt: '', tabs: [] };
      this.workspaces.push(workspace);
    }
    workspace.tabs = structuredClone(this.windowTabs);
    workspace.updatedAt = '2026-09-30T10:00:00.000Z';
    return structuredClone(workspace);
  });
  importWorkspace = vi.fn(async (name: string, tabs: Workspace['tabs']) => {
    let workspace = this.workspaces.find((w) => w.name === name);
    if (!workspace) {
      workspace = { id: `w${++this.ids}`, name, updatedAt: '', tabs: [] };
      this.workspaces.push(workspace);
    }
    workspace.tabs = structuredClone(tabs);
    workspace.updatedAt = '2026-09-30T10:00:00.000Z';
    return structuredClone(workspace);
  });
  openWorkspace = vi.fn(async (id: string) => {
    this.openedWorkspaces.push(id);
  });
  renameWorkspace = vi.fn(async (id: string, name: string) => {
    this.workspaces.find((w) => w.id === id)!.name = name;
  });
  deleteWorkspace = vi.fn(async (id: string) => {
    this.workspaces = this.workspaces.filter((w) => w.id !== id);
  });
  layout: Layout = { sidePanelRight: true, railVisible: true, conversationCollapsed: false };
  getLayout = vi.fn(async () => ({ ...this.layout }));
  setLayout = vi.fn(async (changes: Partial<Layout>) => {
    this.layout = { ...this.layout, ...changes };
    return { ...this.layout };
  });
  protection: ProtectionState = {
    enabled: true,
    hosts: 0,
    updated: 0,
    google: false,
    googleAvailable: false,
  };
  getProtection = vi.fn(async () => ({ ...this.protection }));
  setProtection = vi.fn(async (enabled: boolean) => {
    this.protection = { ...this.protection, enabled };
    return { ...this.protection };
  });
  setGoogleSafeBrowsing = vi.fn(async (google: boolean) => {
    if (!this.protection.googleAvailable) throw new Error('unavailable');
    this.protection = { ...this.protection, google };
    return { ...this.protection };
  });
  defaultBrowser: DefaultBrowserState = { isDefault: false, canSet: true };
  getDefaultBrowser = vi.fn(async () => ({ ...this.defaultBrowser }));
  makeDefaultBrowser = vi.fn(async () => {
    this.defaultBrowser = { ...this.defaultBrowser, isDefault: true };
    return { ...this.defaultBrowser };
  });
  darkVariant: DarkVariant = 'dark';
  getDarkVariant = vi.fn(async () => this.darkVariant);
  setDarkVariant = vi.fn(async (variant: DarkVariant) => {
    this.darkVariant = variant;
    return variant;
  });
  downloads: DownloadEntry[] = [];
  listDownloads = vi.fn(async () => structuredClone(this.downloads));
  readDownload = vi.fn(async (id: string) => {
    if (!this.downloads.some((d) => d.id === id)) throw new BridgeError('unavailable', 'gone');
    return btoa('hi!');
  });
  profileKind: ProfileKind = 'personal';
  getProfileKind = vi.fn(async () => this.profileKind);
  setProfileKind = vi.fn(async (kind: ProfileKind) => {
    if (this.profileKind !== 'personal') throw new BridgeError('profile_locked', 'managed');
    this.profileKind = kind;
    return kind;
  });
  syncStatus: SyncStatus = 'active';
  getSyncStatus = vi.fn(async () => this.syncStatus);
  panels: PanelModule[] = [];
  openPanel = vi.fn(async (module: PanelModule) => {
    this.panels.push(module);
  });
  shortcuts: TopSite[] = [];
  listShortcuts = vi.fn(async () => structuredClone(this.shortcuts));
  addShortcut = vi.fn(async (title: string, url: string) => {
    if (!/^https?:\/\//.test(url)) throw new BridgeError('invalid_request', 'http(s) only');
    this.shortcuts = [...this.shortcuts.filter((s) => s.url !== url), { title, url }];
    return structuredClone(this.shortcuts);
  });
  removeShortcut = vi.fn(async (url: string) => {
    this.shortcuts = this.shortcuts.filter((s) => s.url !== url);
    return structuredClone(this.shortcuts);
  });
  leaveWarning = vi.fn(async () => undefined);
  proceeded: string[] = [];
  proceedAnyway = vi.fn(async (url: string) => {
    this.proceeded.push(url);
  });
  reportAccepted = true;
  reportMistake = vi.fn(async () => this.reportAccepted);
}

export function install(bridge = new FakeBridge()): FakeBridge {
  setPageBridge(bridge);
  return bridge;
}

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

export function sse(
  events: [string, unknown][],
  hold?: Promise<void>,
  signal?: AbortSignal,
): Response {
  const encoder = new TextEncoder();
  return new Response(
    new ReadableStream<Uint8Array>({
      async start(controller) {
        for (const [index, [event, data]] of events.entries()) {
          if (hold && index === events.length - 1) {
            signal?.addEventListener('abort', () =>
              controller.error(new DOMException('aborted', 'AbortError')),
            );
            await hold;
          }
          controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
        }
        controller.close();
      },
    }),
    { headers: { 'content-type': 'text/event-stream' } },
  );
}

export async function settle(
  element: HTMLElement & { updateComplete?: Promise<unknown> },
  rounds = 5,
) {
  for (let i = 0; i < rounds; i += 1) {
    await new Promise((resolve) => setTimeout(resolve, 0));
    await element.updateComplete;
  }
}

export async function until(check: () => boolean, timeout = 2000) {
  const start = Date.now();
  while (!check()) {
    if (Date.now() - start > timeout) throw new Error('condition not met');
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
}

export function mount<T extends HTMLElement>(
  tag: string,
  attributes: Record<string, string> = {},
): T {
  const element = document.createElement(tag) as T;
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  document.body.append(element);
  return element;
}

/** Text of the element's own light DOM and its components' shadow roots. */
export function textOf(root: Element): string {
  let text = '';
  const walk = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) text += node.textContent;
    if (node instanceof Element && node.shadowRoot) walk(node.shadowRoot);
    node.childNodes.forEach(walk);
  };
  walk(root);
  return text.replace(/\s+/g, ' ');
}

export function button(root: Element, label: string): HTMLElement {
  const match = [...root.querySelectorAll('nx-button, button')].find(
    (el) => textOf(el).trim() === label,
  );
  if (!match) throw new Error(`no button "${label}"`);
  return match as HTMLElement;
}

export function click(element: HTMLElement) {
  const inner = element.shadowRoot?.querySelector('button');
  (inner ?? element).click();
}

/** Events of a Nexus run (contract §5): started, text deltas, then `end`. */
export function nexusEvents(
  text: string[],
  end: [string, unknown] = ['run.completed', { error: '' }],
  hold?: Promise<void>,
  signal?: AbortSignal,
): Response {
  return sse(
    [
      ['run.started', {}],
      ...text.map((part): [string, unknown] => ['text.delta', { text: part }]),
      end,
    ],
    hold,
    signal,
  );
}

/**
 * Nexus conversations API: one conversation "c-1", run "r-<n>" for the n-th message whose events
 * come from `runs[n - 1]` (a list of text parts or a ready Response).
 */
export function nexusApi(
  runs: (string[] | ((init: RequestInit) => Response | Promise<Response>))[],
): (url: string, init: RequestInit) => Response | Promise<Response> {
  let sent = 0;
  return (url, init) => {
    if (url.endsWith('/api/conversations')) return json({ id: 'c-1', title: 'New' }, 201);
    if (/\/api\/conversations\/c-1\/messages$/.test(url)) {
      sent += 1;
      return json({ run_id: `r-${sent}` }, 202);
    }
    const run = /\/api\/runs\/r-(\d+)\/events$/.exec(url);
    if (run) {
      const answer = runs[Number(run[1]) - 1]!;
      return typeof answer === 'function' ? answer(init) : nexusEvents(answer);
    }
    throw new Error(`unexpected ${url}`);
  };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
