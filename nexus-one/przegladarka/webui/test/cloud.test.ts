import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import '@nexus/lit';
import { defineCloudApp, type NexusCloudApp } from '../src/pages/cloud/cloud-app.js';
import {
  button,
  click,
  FakeBridge,
  install,
  json,
  mount,
  settle,
  textOf,
  until,
} from './support.js';

defineCloudApp();

const ROOT = '01890000-0000-7000-8000-000000000000';
const FOLDER = '01890000-0000-7000-8000-0000000000f1';
const FILE = '01890000-0000-7000-8000-00000000000f';

let bridge: FakeBridge;
let requests: { method: string; url: string; auth: string | null }[];
let children: Record<string, unknown[]>;

function app(overrides: (url: string) => Response | undefined = () => undefined) {
  const element = mount<NexusCloudApp>('nexus-cloud-app');
  element.fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = new Request(input, init);
    requests.push({
      method: request.method,
      url: request.url,
      auth: request.headers.get('authorization'),
    });
    const custom = overrides(request.url);
    if (custom) return custom;
    const path = new URL(request.url).pathname;
    if (path === '/v1/nodes/root') return json({ id: ROOT, name: '', kind: 'folder' });
    if (path === '/v1/usage')
      return json({
        plan: 'free',
        bytesUsed: 1024,
        bytesReserved: 0,
        quotaBytes: 5 * 1024 ** 3,
        maxUploadBytes: 1,
      });
    const match = /^\/v1\/nodes\/([^/]+)\/children$/.exec(path);
    if (match) return json({ items: children[match[1]!] ?? [] });
    if (path === `/v1/files/${FILE}/link`)
      return json({
        url: 'https://cloud.nexus.test/dl/abc',
        expiresAt: '2026-09-30T11:00:00.000Z',
      });
    return json({ code: 'not_found', title: 'Not found' }, 404);
  }) as typeof fetch;
  return element;
}

beforeEach(() => {
  bridge = install();
  requests = [];
  children = {
    [ROOT]: [
      { id: FOLDER, kind: 'folder', name: 'Projects', size: 0, scanStatus: null },
      { id: FILE, kind: 'file', name: 'report.pdf', size: 2048, scanStatus: 'clean' },
    ],
    [FOLDER]: [],
  };
});
afterEach(() => {
  document.body.replaceChildren();
});

describe('cloud panel', () => {
  it('lists files with the Cloud token, opens folders and files', async () => {
    const element = app();
    await until(() => textOf(element).includes('report.pdf'));
    expect(requests[0]!.auth).toBe('Bearer cloud-token-1');
    expect(textOf(element)).toContain('2 KB');
    expect(textOf(element)).toContain('1 KB of 5 GB used');
    // The root folder has no name; the panel title stands in for it.
    expect(element.querySelector('h1')!.textContent).toBe('Nexus Cloud');
    click(button(element, '📄 report.pdf'));
    await until(() => bridge.opened.length === 1);
    expect(bridge.opened[0]).toBe('https://cloud.nexus.test/dl/abc');
    expect(requests.find((r) => r.url.includes('/link'))!.url).toContain('disposition=inline');
    click(button(element, '📁 Projects'));
    await until(() => textOf(element).includes('No files here yet'));
    expect(element.querySelector('h1')!.textContent).toBe('Projects');
    click(button(element, 'Up one folder'));
    await until(() => textOf(element).includes('report.pdf'));
    await element.up();
    click(button(element, 'Open Nexus Cloud'));
    expect(bridge.opened.at(-1)).toBe('https://my.nexus.test/cloud/');
  });

  it('saves a finished download to the open folder', async () => {
    bridge.downloads = [
      { id: 'd1', name: 'invoice.pdf', mimeType: 'application/pdf', size: 3 },
      { id: 'gone', name: 'old.zip', mimeType: '', size: 10 },
    ];
    const element = app();
    await until(() => textOf(element).includes('invoice.pdf'));
    expect(textOf(element)).toContain('Recent downloads');
    const uploaded: File[] = [];
    element.uploadFactory = (file, options) => ({
      start() {
        uploaded.push(file as File);
        options!.onSuccess!({} as never);
      },
    });
    click(button(element, 'Save to Cloud'));
    await until(() => uploaded.length === 1);
    expect(uploaded[0]!.name).toBe('invoice.pdf');
    expect(uploaded[0]!.type).toBe('application/pdf');
    expect(await uploaded[0]!.text()).toBe('hi!');

    bridge.downloads = [{ id: 'other', name: 'x', mimeType: '', size: 1 }];
    await element.saveDownload({ id: 'gone', name: 'old.zip', mimeType: '', size: 10 });
    expect(element.error).toBe('errorTitle');
    bridge.downloads = [{ id: 'd2', name: 'data', mimeType: '', size: 3 }];
    await element.saveDownload(bridge.downloads[0]!);
    expect(uploaded[1]!.type).toBe('application/octet-stream');

    bridge.listDownloads.mockRejectedValueOnce(new Error('bridge'));
    await element.loadDownloads();
    expect(element.downloads).toEqual([]);
  });

  it('backs up the profile data as JSON into the open folder', async () => {
    bridge.collections = [{ id: 'c1', name: 'Travel', items: [] }];
    bridge.workspaces = [{ id: 'w1', name: 'Work', updatedAt: '', tabs: [] }];
    bridge.darkVariant = 'amoled';
    const element = app();
    await until(() => textOf(element).includes('report.pdf'));
    const uploaded: File[] = [];
    element.uploadFactory = (file, options) => ({
      start() {
        uploaded.push(file as File);
        options!.onSuccess!({} as never);
      },
    });
    await element.backupProfile(new Date('2026-09-30T10:11:12.000Z'));
    expect(uploaded[0]!.name).toBe('nexus-one-backup-2026-09-30-10-11-12.json');
    expect(uploaded[0]!.type).toBe('application/json');
    const backup = JSON.parse(await uploaded[0]!.text());
    expect(backup).toMatchObject({
      format: 'nexus-one-profile-backup',
      version: 1,
      profileKind: 'personal',
      darkVariant: 'amoled',
      collections: [{ name: 'Travel' }],
      workspaces: [{ name: 'Work' }],
    });
    click(button(element, 'Back up profile'));
    await until(() => uploaded.length === 2);

    bridge.listWorkspaces.mockRejectedValueOnce(new Error('prefs'));
    await element.backupProfile();
    expect(element.error).toBe('errorTitle');
  });

  it('uploads files with tus into the open folder and refreshes', async () => {
    const element = app();
    await until(() => textOf(element).includes('report.pdf'));
    const started: { name: string; options: Record<string, unknown>; header?: string }[] = [];
    let fail = false;
    element.uploadFactory = (file, options) => ({
      start() {
        const entry: { name: string; options: Record<string, unknown>; header?: string } = {
          name: (file as File).name,
          options: options as never,
        };
        started.push(entry);
        void (async () => {
          await options!.onBeforeRequest!({
            setHeader: (_name: string, value: string) => (entry.header = value),
          } as never);
          if (fail) options!.onError!(new Error('upload failed: quota'));
          else options!.onSuccess!({} as never);
        })();
      },
    });
    const input = element.querySelector('input[type=file]') as HTMLInputElement;
    const files = new DataTransfer();
    files.items.add(new File(['a'], 'a.txt', { type: 'text/plain' }));
    files.items.add(new File(['b'], 'b.bin'));
    input.files = files.files;
    input.dispatchEvent(new Event('change'));
    await until(() => started.length === 2 && element.uploading === undefined);
    expect(started.map((s) => s.name)).toEqual(['a.txt', 'b.bin']);
    expect(started[0]!.options.endpoint).toBe('https://cloud.nexus.test/v1/uploads');
    expect(started[0]!.options.metadata).toEqual({
      filename: 'a.txt',
      filetype: 'text/plain',
      parentId: ROOT,
    });
    expect((started[1]!.options.metadata as { filetype: string }).filetype).toBe(
      'application/octet-stream',
    );
    expect(started[0]!.header).toMatch(/^Bearer cloud-token-/);
    fail = true;
    element.upload(files.files);
    await until(() => textOf(element).includes('Not enough storage'));
    fail = false;
    element.uploadFactory = (_file, options) => ({
      start: () => options!.onError!(new Error('connection lost')),
    });
    element.upload(files.files);
    await until(() => textOf(element).includes('Something went wrong'));
    element.upload(null);
  });

  it('shows errors with retry, the signed-out state and a missing configuration', async () => {
    let offline = true;
    const element = app((url) => {
      if (offline && url.endsWith('/children')) throw new TypeError('offline');
      return undefined;
    });
    await until(() => textOf(element).includes('Cannot reach Nexus services'));
    offline = false;
    click(button(element, 'Try again'));
    await until(() => textOf(element).includes('report.pdf'));
    children[ROOT] = [{ id: 'x', kind: 'file', name: 'gone.txt', size: 1, scanStatus: null }];
    await element.load();
    await element.open({ id: 'x', kind: 'file', name: 'gone.txt', size: 1, scanStatus: null });
    await settle(element);
    expect(textOf(element)).toContain('Something went wrong');

    document.body.replaceChildren();
    bridge.config = { ...bridge.config, signedIn: false };
    const signedOut = app();
    await settle(signedOut);
    click(button(signedOut, 'Sign in'));
    expect(bridge.signIns).toBe(1);

    document.body.replaceChildren();
    bridge.getServiceConfig.mockRejectedValueOnce(new Error('bridge'));
    const broken = app();
    await settle(broken);
    expect(textOf(broken)).toContain('Something went wrong');
  });
});
