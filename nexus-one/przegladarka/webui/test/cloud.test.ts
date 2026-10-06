import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import '@nexus/lit';
import type { CloudEntry, CloudShare } from '../src/nexus-cloud.js';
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

interface Seen {
  method: string;
  url: URL;
  auth: string | null;
  body: Blob | null;
}

const entry = (path: string, type: 'file' | 'folder', size: number | null = null): CloudEntry => ({
  path,
  name: path.split('/').at(-1)!,
  type,
  size,
  modified: '2026-09-30T10:00:00Z',
  mime: type === 'file' ? 'application/pdf' : null,
  shared_link: false,
});

let bridge: FakeBridge;
let requests: Seen[];
let folders: Record<string, CloudEntry[]>;
let shares: CloudShare[];
let quota: { used: number | null; available: number | null };

function app(overrides: (seen: Seen) => Response | undefined = () => undefined) {
  const element = mount<NexusCloudApp>('nexus-cloud-app');
  element.fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = new Request(input, init);
    const body = ['GET', 'DELETE'].includes(request.method) ? null : await request.blob();
    const seen = {
      method: request.method,
      url: new URL(request.url),
      auth: request.headers.get('authorization'),
      body,
    };
    requests.push(seen);
    const custom = overrides(seen);
    if (custom) return custom;
    const { pathname, searchParams } = seen.url;
    const route = `${request.method} ${pathname}`;
    if (route === 'GET /api/cloud/lista') {
      const path = searchParams.get('path')!;
      return json({ path, folder: null, entries: folders[path] ?? [] });
    }
    if (route === 'GET /api/cloud/miejsce') return json(quota);
    if (route === 'GET /api/cloud/szukaj')
      return json(
        Object.values(folders)
          .flat()
          .filter((item) => item.name.includes(searchParams.get('q')!)),
      );
    if (route === 'GET /api/cloud/pobierz') return new Response('pdf-bytes');
    if (route === 'GET /api/cloud/udostepnienia') return json(shares);
    if (route === 'POST /api/cloud/udostepnienia') {
      const sent = JSON.parse(await body!.text()) as { allow_edit: boolean; password?: string };
      const share = {
        id: String(shares.length + 1),
        url: `https://cloud.nexus.test/s/${shares.length + 1}`,
        expires: null,
        has_password: !!sent.password,
        edycja: sent.allow_edit,
      };
      shares.push(share);
      return json(share, 201);
    }
    if (request.method === 'DELETE' && pathname.startsWith('/api/cloud/udostepnienia/'))
      return json({ ok: true });
    if (route === 'PUT /api/cloud/plik') return json(entry(searchParams.get('path')!, 'file'));
    return json({ detail: 'Not found' }, 404);
  }) as typeof fetch;
  return element;
}

beforeEach(() => {
  bridge = install();
  requests = [];
  shares = [];
  quota = { used: 1024, available: 5 * 1024 ** 3 - 1024 };
  folders = {
    '/': [entry('/Projects', 'folder'), entry('/report.pdf', 'file', 2048)],
    '/Projects': [],
  };
});
afterEach(() => {
  document.body.replaceChildren();
});

describe('cloud panel', () => {
  it('lists the Nexus files with the Cloud token, opens folders and downloads files', async () => {
    const element = app();
    const saved: [string, string][] = [];
    element.saveFile = (blob, name) => void blob.text().then((text) => saved.push([name, text]));
    await until(() => textOf(element).includes('report.pdf'));
    expect(requests[0]!.auth).toBe('Bearer cloud-token-1');
    expect(requests[0]!.url.origin).toBe('https://nexus.test');
    expect(textOf(element)).toContain('2 KB');
    expect(textOf(element)).toContain('1 KB of 5 GB used');
    expect(element.querySelector('h1')!.textContent).toBe('Nexus Cloud');
    click(button(element, '📄 report.pdf'));
    await until(() => saved.length === 1);
    expect(saved[0]).toEqual(['report.pdf', 'pdf-bytes']);
    click(button(element, '📁 Projects'));
    await until(() => textOf(element).includes('No files here yet'));
    expect(element.querySelector('h1')!.textContent).toBe('Projects');
    click(button(element, 'Up one folder'));
    await until(() => textOf(element).includes('report.pdf'));
    await element.up();
    expect(element.path).toBe('/');
    click(button(element, 'Open Nexus Cloud'));
    expect(bridge.opened.at(-1)).toBe('https://nexus.test/m/cloud');

    quota = { used: 2048, available: null };
    await element.load();
    await settle(element);
    expect(textOf(element)).toContain('2 KB used');
    quota = { used: null, available: null };
    await element.load();
    await settle(element);
    expect(textOf(element)).not.toContain('used');
  });

  it('searches files by name', async () => {
    const element = app();
    await until(() => textOf(element).includes('report.pdf'));
    await element.search('rep');
    await settle(element);
    expect(requests.at(-1)!.url.searchParams.get('q')).toBe('rep');
    expect(textOf(element)).not.toContain('Projects');
    expect(textOf(element)).toContain('report.pdf');
    await element.search('zzz');
    await settle(element);
    expect(textOf(element)).toContain('No files match');
    await element.search('z');
    await settle(element);
    expect(textOf(element)).toContain('report.pdf');
    const field = element.querySelector('nx-text-field')!;
    field.dispatchEvent(new CustomEvent('nx-input', { detail: { value: 'Proj' }, bubbles: true }));
    await until(() => !textOf(element).includes('report.pdf'));
    await element.open(entry('/Projects', 'folder'));
    expect(element.query).toBe('');
  });

  it('shares a file with people outside Nexus by link, also with editing', async () => {
    const element = app();
    const copied: string[] = [];
    element.writeClipboard = async (text) => void copied.push(text);
    await until(() => textOf(element).includes('report.pdf'));
    click(button(element, 'Share'));
    await until(() => textOf(element).includes('No links yet'));
    expect(textOf(element)).toContain('Share “Projects”');
    click(button(element, 'Close'));
    await settle(element);
    await element.share(folders['/']![1]!);
    await settle(element);
    expect(requests.at(-1)!.url.searchParams.get('path')).toBe('/report.pdf');
    const toggle = element.querySelector('nx-switch')!;
    toggle.dispatchEvent(
      new CustomEvent('nx-change', { detail: { checked: true }, bubbles: true }),
    );
    const password = element.querySelectorAll('nx-text-field')[1]!;
    password.dispatchEvent(
      new CustomEvent('nx-input', { detail: { value: 's3cret' }, bubbles: true }),
    );
    const date = element.querySelector<HTMLInputElement>('input[type=date]')!;
    date.value = '2026-12-31';
    date.dispatchEvent(new Event('input'));
    click(button(element, 'Create link'));
    await until(() => textOf(element).includes('Link copied'));
    const created = requests.find((r) => r.method === 'POST')!;
    expect(JSON.parse(await created.body!.text())).toEqual({
      path: '/report.pdf',
      allow_edit: true,
      password: 's3cret',
      expires: '2026-12-31',
    });
    expect(copied).toEqual(['https://cloud.nexus.test/s/1']);
    expect(textOf(element)).toContain('Can edit · Password');

    await element.createShare();
    await settle(element);
    expect(textOf(element)).toContain('Can view');
    click(button(element, 'Copy link'));
    await until(() => copied.length === 3);
    element.writeClipboard = async () => {
      throw new Error('denied');
    };
    await element.copy('https://x');
    expect(element.copied).toBe('https://x');
    shares[0] = { ...shares[0]!, expires: '2026-12-31', edycja: undefined, permissions: 15 };
    await element.share(folders['/']![1]!);
    await settle(element);
    expect(textOf(element)).toContain('2026-12-31');
    await element.removeShare(shares[0]!);
    await settle(element);
    expect(requests.at(-1)!.method).toBe('DELETE');
    expect(element.shares).toHaveLength(1);
  });

  it('reports sharing failures', async () => {
    const element = app(({ method, url }) =>
      url.pathname.startsWith('/api/cloud/udostepnienia') && method !== 'GET'
        ? json({ detail: 'Nope' }, 500)
        : url.pathname === '/api/cloud/udostepnienia' && url.searchParams.get('path') === '/x'
          ? json({ detail: 'Nope' }, 500)
          : undefined,
    );
    await until(() => textOf(element).includes('report.pdf'));
    await element.share(entry('/x', 'file'));
    await settle(element);
    expect(element.shares).toBeUndefined();
    expect(textOf(element)).toContain('Something went wrong');
    await element.share(entry('/report.pdf', 'file'));
    await element.createShare();
    expect(element.error).toBe('cloudUnavailable');
    await element.removeShare({
      id: '9',
      url: '',
      expires: null,
      has_password: false,
      permissions: 1,
    });
    expect(element.error).toBe('cloudUnavailable');
  });

  it('edits text files directly in Nexus Cloud and handles a newer version', async () => {
    folders['/']!.push(entry('/notes.md', 'file', 12));
    let cloudText = 'first draft';
    const element = app((seen) => {
      const { method, url } = seen;
      if (method === 'GET' && url.pathname === '/api/cloud/pobierz') return new Response(cloudText);
      return undefined;
    });
    await until(() => textOf(element).includes('notes.md'));
    // Only text files can be edited in the panel.
    expect(
      [...element.querySelectorAll('nx-button')].filter((b) => textOf(b).trim() === 'Edit'),
    ).toHaveLength(1);
    click(button(element, 'Edit'));
    await until(() => element.editing !== undefined);
    await settle(element);
    const editor = element.querySelector<HTMLTextAreaElement>('textarea.editor')!;
    expect(editor.value).toBe('first draft');
    expect(editor.getAttribute('aria-label')).toBe('Content of notes.md');
    const { sha256Hex } = await import('../src/nexus-cloud.js');
    expect(element.editing!.base).toBe(await sha256Hex('first draft'));

    editor.value = 'second draft';
    editor.dispatchEvent(new Event('input'));
    let puts: { ifMatch: string | null; body: string }[] = [];
    const conflict = (
      seen: { method: string; url: URL; body: Blob | null },
      ifMatch: string | null,
    ) =>
      seen.method === 'PUT' && ifMatch && cloudText !== 'first draft'
        ? json({ wersja_serwera: cloudText, sha256: null, etag: 'e' }, 412)
        : undefined;
    const fetchImpl = element.fetchImpl;
    element.fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const request = new Request(input, init);
      if (request.method === 'PUT') {
        const ifMatch = request.headers.get('if-match');
        puts.push({ ifMatch, body: await request.clone().text() });
        const refused = conflict({ method: 'PUT', url: new URL(request.url), body: null }, ifMatch);
        if (refused) return refused;
        cloudText = puts.at(-1)!.body;
      }
      return fetchImpl(request);
    }) as typeof fetch;
    click(button(element, 'Save'));
    await until(() => textOf(element).includes('Saved in Nexus Cloud'));
    expect(puts[0]).toEqual({ ifMatch: await sha256Hex('first draft'), body: 'second draft' });
    expect(element.editing!.base).toBe(await sha256Hex('second draft'));

    // Someone changes the file in Nexus meanwhile.
    cloudText = 'changed in Nexus';
    editor.value = 'third draft';
    editor.dispatchEvent(new Event('input'));
    puts = [];
    await element.saveEdit();
    await settle(element);
    expect(textOf(element)).toContain('The file changed in Nexus Cloud since you opened it.');
    expect(element.editing!.conflict).toBe('changed in Nexus');
    click(button(element, 'Save anyway'));
    await until(() => element.editing?.saved === true);
    expect(puts.at(-1)).toEqual({ ifMatch: null, body: 'third draft' });

    cloudText = 'changed again';
    await element.saveEdit();
    await element.loadNewer();
    await settle(element);
    expect(element.querySelector<HTMLTextAreaElement>('textarea.editor')!.value).toBe(
      'changed again',
    );
    click(button(element, 'Close'));
    await settle(element);
    expect(element.querySelector('textarea.editor')).toBeNull();

    element.fetchImpl = (async () => json({ detail: 'x' }, 500)) as typeof fetch;
    await element.edit(entry('/notes.md', 'file', 12));
    expect(element.error).toBe('cloudUnavailable');
    element.editing = { entry: entry('/notes.md', 'file', 12), text: 'x', base: 'b' };
    await element.saveEdit();
    expect(element.error).toBe('cloudUnavailable');
  });

  it('saves a finished download to the open folder', async () => {
    bridge.downloads = [
      { id: 'd1', name: 'invoice.pdf', mimeType: 'application/pdf', size: 3 },
      { id: 'gone', name: 'old.zip', mimeType: '', size: 10 },
    ];
    const element = app();
    await until(() => textOf(element).includes('invoice.pdf'));
    expect(textOf(element)).toContain('Recent downloads');
    click(button(element, 'Save to Cloud'));
    await until(() => requests.some((r) => r.method === 'PUT'));
    const put = requests.find((r) => r.method === 'PUT')!;
    expect(put.url.searchParams.get('path')).toBe('/invoice.pdf');
    expect(await put.body!.text()).toBe('hi!');
    expect(put.auth).toMatch(/^Bearer cloud-token-/);

    bridge.downloads = [{ id: 'other', name: 'x', mimeType: '', size: 1 }];
    await element.saveDownload({ id: 'gone', name: 'old.zip', mimeType: '', size: 10 });
    expect(element.error).toBe('errorTitle');
    bridge.downloads = [{ id: 'd2', name: 'data', mimeType: '', size: 3 }];
    await element.saveDownload(bridge.downloads[0]!);
    expect(requests.filter((r) => r.method === 'PUT').at(-1)!.body!.type).toBe(
      'application/octet-stream',
    );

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
    await element.backupProfile(new Date('2026-09-30T10:11:12.000Z'));
    const put = requests.find((r) => r.method === 'PUT')!;
    expect(put.url.searchParams.get('path')).toBe('/nexus-one-backup-2026-09-30-10-11-12.json');
    expect(JSON.parse(await put.body!.text())).toMatchObject({
      format: 'nexus-one-profile-backup',
      version: 1,
      profileKind: 'personal',
      darkVariant: 'amoled',
      collections: [{ name: 'Travel' }],
      workspaces: [{ name: 'Work' }],
    });
    click(button(element, 'Back up profile'));
    await until(() => requests.filter((r) => r.method === 'PUT').length === 2);

    bridge.listWorkspaces.mockRejectedValueOnce(new Error('prefs'));
    await element.backupProfile();
    expect(element.error).toBe('errorTitle');
  });

  it('uploads files into the open folder, large ones in chunks, and refreshes', async () => {
    const element = app(({ method, url }) => {
      if (method === 'POST' && url.pathname === '/api/cloud/przesylanie')
        return json({ upload_id: 'u1' }, 201);
      if (url.pathname.startsWith('/api/cloud/przesylanie/u1')) return json({ ok: true });
      return undefined;
    });
    await until(() => textOf(element).includes('report.pdf'));
    await element.open(folders['/']![0]!);
    const input = element.querySelector('input[type=file]') as HTMLInputElement;
    const files = new DataTransfer();
    files.items.add(new File(['a'], 'a.txt', { type: 'text/plain' }));
    files.items.add(new File(['b'], 'b.bin'));
    input.files = files.files;
    input.dispatchEvent(new Event('change'));
    await until(
      () => requests.filter((r) => r.method === 'PUT').length === 2 && !element.uploading,
    );
    expect(
      requests.filter((r) => r.method === 'PUT').map((r) => r.url.searchParams.get('path')),
    ).toEqual(['/Projects/a.txt', '/Projects/b.bin']);
    expect(requests.at(-2)!.url.pathname).toBe('/api/cloud/lista');

    const { NexusCloud } = await import('../src/nexus-cloud.js');
    const cloud = new NexusCloud(element.fetchImpl, 'https://nexus.test');
    const big = new File(['0123456789'], 'big.bin', { lastModified: 5000 });
    requests = [];
    await cloud.upload(big, '/big.bin', 4);
    expect(requests.map((r) => `${r.method} ${r.url.pathname}`)).toEqual([
      'POST /api/cloud/przesylanie',
      'PUT /api/cloud/przesylanie/u1/1',
      'PUT /api/cloud/przesylanie/u1/2',
      'PUT /api/cloud/przesylanie/u1/3',
      'POST /api/cloud/przesylanie/u1/zakoncz',
    ]);
    expect(JSON.parse(await requests.at(-1)!.body!.text())).toEqual({
      path: '/big.bin',
      size: 10,
      mtime: 5,
    });
    await element.upload(null);
  });

  it('aborts a failed chunked upload and reports the plan limit', async () => {
    const element = app(({ method, url }) => {
      if (method === 'POST' && url.pathname === '/api/cloud/przesylanie')
        return json({ upload_id: 'u2' }, 201);
      if (method === 'PUT' && url.pathname === '/api/cloud/przesylanie/u2/2')
        return json({ detail: 'Space' }, 402);
      if (url.pathname.startsWith('/api/cloud/przesylanie/u2')) return json({ ok: true });
      if (method === 'PUT') return json({ detail: 'Space' }, 402);
      return undefined;
    });
    await until(() => textOf(element).includes('report.pdf'));
    const { NexusCloud } = await import('../src/nexus-cloud.js');
    const cloud = new NexusCloud(element.fetchImpl, 'https://nexus.test');
    await expect(cloud.upload(new File(['01234567'], 'x'), '/x', 4)).rejects.toMatchObject({
      code: 'plan_limit',
    });
    expect(requests.at(-1)!.method).toBe('DELETE');
    await element.upload([new File(['a'], 'a.txt')]);
    await settle(element);
    expect(textOf(element)).toContain('Not enough storage in your plan.');
  });

  it('tells when the Nexus file service is down', async () => {
    const element = app(({ url }) =>
      url.pathname === '/api/cloud/lista'
        ? new Response('Bad gateway', { status: 502 })
        : undefined,
    );
    await until(() => textOf(element).includes('Nexus Cloud is not available right now.'));
  });

  it('offers the plans page when the account has no Nexus plan', async () => {
    const element = app(({ url }) =>
      url.pathname === '/api/cloud/lista'
        ? json({ kod: 'wymagana_usluga_nexus', zakup_url: 'https://nexus.test/cennik' }, 402)
        : undefined,
    );
    await until(() => textOf(element).includes('See plans'));
    click(button(element, 'See plans'));
    expect(bridge.opened).toEqual(['https://nexus.test/cennik']);
  });

  it('shows errors with retry, the signed-out state and a missing configuration', async () => {
    let offline = true;
    const element = app(({ url }) => {
      if (offline && url.pathname === '/api/cloud/lista') throw new TypeError('offline');
      return undefined;
    });
    await until(() => textOf(element).includes('Cannot reach Nexus services'));
    offline = false;
    click(button(element, 'Try again'));
    await until(() => textOf(element).includes('report.pdf'));
    await element.open(entry('/gone.txt', 'file'));
    await settle(element);
    expect(textOf(element)).not.toContain('Something went wrong');
    element.saveFile = () => {
      throw new Error('disk');
    };
    await element.open(entry('/gone.txt', 'file'));
    await settle(element);
    expect(textOf(element)).toContain('Something went wrong');
    await element.search('report');
    expect(element.results).toHaveLength(1);
    element.fetchImpl = (async () => json({ detail: 'x' }, 500)) as typeof fetch;
    await element.search('report');
    expect(element.error).toBe('cloudUnavailable');
    element.fetchImpl = (async () => json({ detail: 'x' }, 400)) as typeof fetch;
    await element.search('report');
    expect(element.error).toBe('errorTitle');

    document.body.replaceChildren();
    bridge.config = { ...bridge.config, signedIn: false };
    const signedOut = app();
    await settle(signedOut);
    click(button(signedOut, 'Sign in'));
    expect(bridge.signIns).toBe(1);
    bridge.config = { ...bridge.config, signedIn: true };
    bridge.accountChanged();
    await until(() => textOf(signedOut).includes('report.pdf'));

    document.body.replaceChildren();
    bridge.getServiceConfig.mockRejectedValueOnce(new Error('bridge'));
    const broken = app();
    await settle(broken);
    expect(textOf(broken)).toContain('Something went wrong');
  });
});

describe('cloud panel file management', () => {
  /** Answers the management API like Nexus: folders, rename, trash and versions. */
  function manage(seen: Seen): Response | undefined {
    const route = `${seen.method} ${seen.url.pathname}`;
    if (route === 'POST /api/cloud/folder') return json({}, 201);
    if (route === 'POST /api/cloud/zmien-nazwe') return json(entry('/renamed.pdf', 'file'));
    if (route === 'POST /api/cloud/usun') return json({ ok: true, deleted: 1 });
    if (route === 'GET /api/cloud/kosz') {
      return json([
        {
          id: 'old.txt.d1',
          name: 'old.txt',
          original: '/old.txt',
          type: 'file',
          size: 3,
          deleted: 1,
        },
        { id: 'Dir.d2', name: 'Dir', original: '/Dir', type: 'folder', size: null, deleted: 2 },
      ]);
    }
    if (route === 'POST /api/cloud/kosz/przywroc') return json({ ok: true });
    if (route === 'GET /api/cloud/wersje') {
      return json([
        { id: '1700000000', modified: '2026-09-29T10:00:00Z', size: 10 },
        { id: '1600000000', modified: null, size: null },
      ]);
    }
    if (route === 'GET /api/cloud/wersje/pobierz') return new Response('old-bytes');
    if (route === 'POST /api/cloud/wersje/przywroc') return json(entry('/report.pdf', 'file'));
    return undefined;
  }

  const bodyOf = async (route: string) => {
    const seen = requests.find((r) => `${r.method} ${r.url.pathname}` === route)!;
    return JSON.parse(await seen.body!.text()) as unknown;
  };

  it('creates folders, renames and deletes after a confirmation', async () => {
    const element = app(manage);
    await until(() => textOf(element).includes('report.pdf'));
    click(button(element, 'New folder'));
    await settle(element);
    const form = element.querySelector<HTMLFormElement>('.inline-form')!;
    form.querySelector<HTMLInputElement>('[name=name]')!.value = '  ';
    form.requestSubmit();
    await settle(element);
    expect(requests.some((r) => r.url.pathname === '/api/cloud/folder')).toBe(false);
    form.querySelector<HTMLInputElement>('[name=name]')!.value = 'Faktury';
    form.requestSubmit();
    await until(() => requests.some((r) => r.url.pathname === '/api/cloud/folder'));
    expect(await bodyOf('POST /api/cloud/folder')).toEqual({ path: '/Faktury' });
    await until(() => !element.creatingFolder);

    click(element.querySelector<HTMLElement>('[aria-label="More for report.pdf"]')!);
    await settle(element);
    click(button(element, 'Rename'));
    await settle(element);
    const rename = element.querySelector<HTMLFormElement>('.item__actions')!;
    rename.requestSubmit();
    await settle(element);
    expect(requests.some((r) => r.url.pathname === '/api/cloud/zmien-nazwe')).toBe(false);
    click(element.querySelector<HTMLElement>('[aria-label="More for report.pdf"]')!);
    click(element.querySelector<HTMLElement>('[aria-label="More for report.pdf"]')!);
    await settle(element);
    click(button(element, 'Rename'));
    await settle(element);
    const field = element.querySelector<HTMLInputElement>('.item__actions [name=name]')!;
    field.value = 'renamed.pdf';
    element.querySelector<HTMLFormElement>('.item__actions')!.requestSubmit();
    await until(() => requests.some((r) => r.url.pathname === '/api/cloud/zmien-nazwe'));
    expect(await bodyOf('POST /api/cloud/zmien-nazwe')).toEqual({
      path: '/report.pdf',
      name: 'renamed.pdf',
    });

    await until(() => element.actions === undefined);
    click(element.querySelector<HTMLElement>('[aria-label="More for Projects"]')!);
    await settle(element);
    expect(element.querySelector('.item__actions')!.textContent).not.toContain('Versions');
    click(button(element, 'Delete'));
    await settle(element);
    expect(requests.some((r) => r.url.pathname === '/api/cloud/usun')).toBe(false);
    click(button(element, 'Move to trash?'));
    await until(() => requests.some((r) => r.url.pathname === '/api/cloud/usun'));
    expect(await bodyOf('POST /api/cloud/usun')).toEqual({ paths: ['/Projects'] });
  });

  it('restores from the trash and brings back versions', async () => {
    const element = app(manage);
    const saved: string[] = [];
    element.saveFile = (_blob, name) => void saved.push(name);
    await until(() => textOf(element).includes('report.pdf'));
    click(button(element, 'Trash'));
    await until(() => textOf(element).includes('old.txt'));
    expect(textOf(element)).toContain('/Dir');
    click(button(element, 'Restore'));
    await until(() => requests.some((r) => r.url.pathname === '/api/cloud/kosz/przywroc'));
    expect(await bodyOf('POST /api/cloud/kosz/przywroc')).toEqual({ id: 'old.txt.d1' });
    await until(() => element.trashItems?.length === 1);
    click(button(element, 'Trash'));
    await settle(element);
    expect(element.trashItems).toBeUndefined();

    click(element.querySelector<HTMLElement>('[aria-label="More for report.pdf"]')!);
    await settle(element);
    click(button(element, 'Versions'));
    await until(() => textOf(element).includes('Versions: report.pdf'));
    const section = element.querySelector('[aria-labelledby="cloud-versions"]')!;
    click(
      [...section.querySelectorAll<HTMLElement>('nx-button')].find(
        (b) => textOf(b).trim() === 'Download',
      )!,
    );
    await until(() => saved.length === 1);
    expect(saved).toEqual(['report.pdf']);
    click(
      [...section.querySelectorAll<HTMLElement>('nx-button')].find(
        (b) => textOf(b).trim() === 'Restore',
      )!,
    );
    await until(() => requests.some((r) => r.url.pathname === '/api/cloud/wersje/przywroc'));
    expect(await bodyOf('POST /api/cloud/wersje/przywroc')).toEqual({
      path: '/report.pdf',
      version: '1700000000',
    });
    click(button(element, 'Close'));
    await settle(element);
    expect(element.versions).toBeUndefined();
  });

  it('shows an empty trash, no versions and failures', async () => {
    let failing = false;
    const element = app((seen) => {
      if (
        failing &&
        seen.url.pathname !== '/api/cloud/lista' &&
        seen.url.pathname !== '/api/cloud/miejsce'
      ) {
        return json({ detail: 'down' }, 500);
      }
      if (seen.url.pathname === '/api/cloud/kosz') return json([]);
      if (seen.url.pathname === '/api/cloud/wersje') return json([]);
      return undefined;
    });
    await until(() => textOf(element).includes('report.pdf'));
    await element.showTrash();
    await settle(element);
    expect(textOf(element)).toContain('The trash is empty.');
    const report = folders['/']![1]!;
    await element.showVersions(report);
    await settle(element);
    expect(textOf(element)).toContain('No previous versions.');
    failing = true;
    element.trashItems = undefined;
    for (const action of [
      () => element.showTrash(),
      () => element.createFolder('X'),
      () => element.rename(report, 'Y'),
      () => element.showVersions(report),
      () =>
        element.restoreTrash({
          id: 'a',
          name: 'a',
          original: '/a',
          type: 'file',
          size: 1,
          deleted: 1,
        }),
      () => element.downloadVersion({ id: '1', modified: null, size: null }),
      () => element.restoreVersion({ id: '1', modified: null, size: null }),
    ]) {
      element.error = undefined;
      await action();
      expect(element.error).toBe('cloudUnavailable');
    }
    element.confirmDelete = report.path;
    element.error = undefined;
    await element.deleteEntry(report);
    expect(element.error).toBe('cloudUnavailable');
  });
});

describe('cloud panel favourites', () => {
  it('lists favourites and marks files like the Nexus app', async () => {
    let favorite = false;
    const element = app((seen) => {
      const route = `${seen.method} ${seen.url.pathname}`;
      if (route === 'GET /api/cloud/ulubione') {
        return json(favorite ? [{ ...entry('/report.pdf', 'file', 2048), favorite: true }] : []);
      }
      if (route === 'POST /api/cloud/ulubione') {
        favorite = !favorite;
        return json({ ok: true, favorite });
      }
      return undefined;
    });
    await until(() => textOf(element).includes('report.pdf'));
    click(button(element, 'Favourites'));
    await until(() => textOf(element).includes('No favourites yet.'));
    click(button(element, 'Favourites'));
    await settle(element);
    click(element.querySelector<HTMLElement>('[aria-label="More for report.pdf"]')!);
    await settle(element);
    click(button(element, 'Add to favourites'));
    await until(() =>
      requests.some((r) => r.url.pathname === '/api/cloud/ulubione' && r.method === 'POST'),
    );
    click(button(element, 'Favourites'));
    await until(() => element.querySelector('.item__favorite') !== null);
    click(element.querySelector<HTMLElement>('[aria-label="More for report.pdf"]')!);
    await settle(element);
    click(button(element, 'Remove from favourites'));
    await until(() => element.favorites?.length === 0);
    click(button(element, 'Favourites'));
    await settle(element);
    expect(element.favorites).toBeUndefined();
  });

  it('reports failures of favourites', async () => {
    const element = app((seen) =>
      seen.url.pathname === '/api/cloud/ulubione' ? json({ detail: 'down' }, 500) : undefined,
    );
    await until(() => textOf(element).includes('report.pdf'));
    await element.toggleFavorites();
    expect(element.error).toBe('cloudUnavailable');
    element.error = undefined;
    await element.setFavorite(folders['/']![1]!, true);
    expect(element.error).toBe('cloudUnavailable');
  });
});

describe('cloud panel move', () => {
  it('moves an item to another folder', async () => {
    let failing = false;
    const element = app((seen) =>
      seen.url.pathname === '/api/cloud/przenies'
        ? failing
          ? json({ detail: 'down' }, 500)
          : json({ ok: true, paths: ['/Projects/report.pdf'] })
        : undefined,
    );
    await until(() => textOf(element).includes('report.pdf'));
    click(element.querySelector<HTMLElement>('[aria-label="More for report.pdf"]')!);
    await settle(element);
    click(button(element, 'Move'));
    await settle(element);
    const form = element.querySelector<HTMLFormElement>('.item__actions')!;
    expect(form.querySelector<HTMLInputElement>('[name=folder]')!.value).toBe('/');
    form.requestSubmit();
    await settle(element);
    expect(requests.some((r) => r.url.pathname === '/api/cloud/przenies')).toBe(false);
    click(element.querySelector<HTMLElement>('[aria-label="More for report.pdf"]')!);
    click(element.querySelector<HTMLElement>('[aria-label="More for report.pdf"]')!);
    await settle(element);
    click(button(element, 'Move'));
    await settle(element);
    element.querySelector<HTMLInputElement>('.item__actions [name=folder]')!.value = 'Projects/';
    element.querySelector<HTMLFormElement>('.item__actions')!.requestSubmit();
    await until(() => requests.some((r) => r.url.pathname === '/api/cloud/przenies'));
    const sent = requests.find((r) => r.url.pathname === '/api/cloud/przenies')!;
    expect(JSON.parse(await sent.body!.text())).toEqual({
      paths: ['/report.pdf'],
      destination: '/Projects',
    });
    failing = true;
    await element.move(folders['/']![1]!, '/Projects');
    expect(element.error).toBe('cloudUnavailable');
  });
});

describe('cloud panel drive on this computer', () => {
  it('issues WebDAV access with copy buttons and explains a missing plan', async () => {
    let plan = true;
    const element = app((seen) => {
      if (seen.url.pathname !== '/api/nexus-one/chmura/dostep') return undefined;
      return plan
        ? json({
            webdav_url: 'https://cloud.nexus.test/remote.php/dav/files/nexus-1/',
            login: 'nexus-1',
            haslo_aplikacji: 'Secret123',
          })
        : json(
            { kod: 'wymagana_synchronizacja_chmury', zakup_url: 'https://nexus.test/plany' },
            402,
          );
    });
    const copied: string[] = [];
    element.writeClipboard = async (text) => void copied.push(text);
    await until(() => textOf(element).includes('report.pdf'));
    click(button(element, 'Drive on this computer'));
    await settle(element);
    click(button(element, 'Issue access'));
    await until(() => textOf(element).includes('nexus-1/'));
    expect(requests.find((r) => r.url.pathname === '/api/nexus-one/chmura/dostep')!.method).toBe(
      'POST',
    );
    const section = element.querySelector('[aria-labelledby="cloud-device"]')!;
    const copies = [...section.querySelectorAll<HTMLElement>('nx-button')];
    expect(textOf(section)).not.toContain('Secret123');
    click(copies[2]!);
    await settle(element);
    expect(copied).toEqual(['Secret123']);
    click(button(element, 'Show password'));
    await settle(element);
    expect(textOf(section)).toContain('Secret123');
    click(button(element, 'Hide password'));
    await settle(element);
    expect(textOf(section)).not.toContain('Secret123');
    expect(textOf(section)).toContain('Map network drive');

    click(button(element, 'Drive on this computer'));
    await settle(element);
    expect(element.device).toBeUndefined();
    plan = false;
    click(button(element, 'Drive on this computer'));
    await settle(element);
    click(button(element, 'Issue access'));
    await until(() => element.error === 'cloudDeviceNeedsPlan');
    expect(element.plansUrl).toBe('https://nexus.test/plany');
  });

  it('reports other failures of the drive access', async () => {
    const element = app((seen) =>
      seen.url.pathname === '/api/nexus-one/chmura/dostep'
        ? json({ detail: 'down' }, 500)
        : undefined,
    );
    await until(() => textOf(element).includes('report.pdf'));
    await element.issueDeviceAccess();
    expect(element.error).toBe('cloudUnavailable');
  });
});

describe('cloud panel folder archive', () => {
  it('downloads a folder as a ZIP archive', async () => {
    let failing = false;
    const element = app((seen) =>
      seen.url.pathname === '/api/cloud/zip'
        ? failing
          ? json({ detail: 'down' }, 500)
          : new Response('zip-bytes')
        : undefined,
    );
    const saved: string[] = [];
    element.saveFile = (_blob, name) => void saved.push(name);
    await until(() => textOf(element).includes('Projects'));
    click(element.querySelector<HTMLElement>('[aria-label="More for Projects"]')!);
    await settle(element);
    click(button(element, 'Download as ZIP'));
    await until(() => saved.length === 1);
    expect(saved).toEqual(['Projects.zip']);
    const sent = requests.find((r) => r.url.pathname === '/api/cloud/zip')!;
    expect(JSON.parse(await sent.body!.text())).toEqual({ paths: ['/Projects'] });
    failing = true;
    await element.downloadZip(folders['/']![0]!);
    expect(element.error).toBe('cloudUnavailable');
  });
});
