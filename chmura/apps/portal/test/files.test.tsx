import { cleanup, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { navigation } from '../src/navigation';
import { SCAN_POLL_MS } from '../src/pages/Files';
import { FakeApi, json, node, problem, renderApp, ROOT, rootNode } from './support';

const tus = vi.hoisted(() => ({
  fail: false,
  started: [] as {
    file: File;
    options: Record<string, unknown>;
    headers: Record<string, string>;
  }[],
}));
vi.mock('tus-js-client', () => ({
  Upload: class {
    constructor(
      private readonly file: File,
      private readonly options: {
        metadata: Record<string, string>;
        onBeforeRequest: (request: {
          setHeader: (name: string, value: string) => void;
        }) => Promise<void>;
        onProgress: (sent: number, total: number) => void;
        onError: (error: Error) => void;
        onSuccess: () => void;
      },
    ) {}
    start() {
      const headers: Record<string, string> = {};
      tus.started.push({ file: this.file, options: this.options as never, headers });
      void (async () => {
        await this.options.onBeforeRequest({ setHeader: (name, value) => (headers[name] = value) });
        this.options.onProgress(1, 2);
        if (tus.fail) this.options.onError(new Error('connection lost'));
        else this.options.onSuccess();
      })();
    }
  },
}));

let fake: FakeApi;
let assign: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  fake = new FakeApi();
  tus.fail = false;
  tus.started.length = 0;
  assign = vi.spyOn(navigation, 'assign').mockImplementation(() => undefined);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const FOLDER = '01890000-0000-7000-8000-0000000000f1';
const folder = node({
  id: FOLDER,
  kind: 'folder',
  name: 'Projects',
  size: 0,
  mimeType: null,
  scanStatus: null,
});

describe('session', () => {
  it('sends visitors without an Account session to the Account sign-in', async () => {
    fake.signedIn = false;
    renderApp(fake, '/f/x?view=list');
    await waitFor(() =>
      expect(assign).toHaveBeenCalledWith(expect.stringMatching(/^\/signin\?next=/)),
    );
  });

  it('exchanges the Account token for a Cloud token and renews it after a 401', async () => {
    let first = true;
    fake.on('GET /cloud-api/v1/nodes/{id}/children', () => {
      if (first) {
        first = false;
        return problem('token_expired', 401);
      }
      return json({ items: [folder] });
    });
    renderApp(fake);
    expect(await screen.findByRole('link', { name: 'Projects' })).toBeTruthy();
    expect(fake.last('POST /v1/auth/service-token')!.body).toEqual({ audience: 'cloud' });
    expect(fake.last('POST /v1/auth/service-token')!.headers.get('authorization')).toBe(
      'Bearer account-token',
    );
    expect(fake.last('GET /cloud-api/v1/nodes/{id}/children')!.headers.get('authorization')).toBe(
      'Bearer cloud-token-2',
    );
    expect(screen.getByText('1 GB of 5 GB used')).toBeTruthy();
  });

  it('signs out through the Account API', async () => {
    renderApp(fake);
    await userEvent.click(await screen.findByRole('button', { name: 'Sign out' }));
    await waitFor(() => expect(assign).toHaveBeenCalledWith('/signin'));
    expect(fake.last('POST /v1/auth/logout')).toBeTruthy();
  });

  it('treats an unreachable Account API as signed out', async () => {
    fake.on('GET /v1/auth/session', () => {
      throw new TypeError('offline');
    });
    renderApp(fake);
    await waitFor(() => expect(assign).toHaveBeenCalled());
  });

  it('gives up when the token exchange keeps failing', async () => {
    fake.on('POST /v1/auth/service-token', () => problem('unauthenticated', 401));
    fake.on('POST /v1/auth/refresh', () => problem('no_session', 401));
    renderApp(fake);
    await waitFor(() => expect(assign).toHaveBeenCalled());
  });
});

describe('files', () => {
  it('lists folders and files with scan states, opens folders and shows the path', async () => {
    fake.on('GET /cloud-api/v1/nodes/{id}/children', (_r, url) =>
      url.pathname.includes(ROOT)
        ? json({
            items: [
              folder,
              node(),
              node({ id: 'a', name: 'virus.exe', scanStatus: 'infected' }),
              node({ id: 'b', name: 'new.iso', scanStatus: 'pending' }),
            ],
          })
        : json({ items: [] }),
    );
    fake.on('GET /cloud-api/v1/nodes/{id}', () =>
      json({
        ...folder,
        path: [
          { id: ROOT, name: '' },
          { id: FOLDER, name: 'Projects' },
        ],
      }),
    );
    renderApp(fake);
    expect(await screen.findByRole('heading', { name: 'My files', level: 1 })).toBeTruthy();
    expect(screen.getByText('Blocked: malware')).toBeTruthy();
    expect(screen.getByText('Scanning')).toBeTruthy();
    expect(screen.getAllByText('2 KB').length).toBeGreaterThan(0);
    await userEvent.click(screen.getByRole('link', { name: 'Projects' }));
    expect(await screen.findByRole('heading', { name: 'Projects', level: 1 })).toBeTruthy();
    expect(screen.getByText('This folder is empty')).toBeTruthy();
    const crumbs = screen.getByRole('navigation', { name: 'Folder path' });
    expect(within(crumbs).getByText('Projects').getAttribute('aria-current')).toBe('page');
    await userEvent.click(within(crumbs).getByRole('link', { name: 'My files' }));
    expect(await screen.findByRole('heading', { name: 'My files', level: 1 })).toBeTruthy();
  });

  it('refreshes the folder until pending scans finish', async () => {
    let lists = 0;
    fake.on('GET /cloud-api/v1/nodes/{id}/children', () =>
      json({
        items: [node({ id: 'b', name: 'new.iso', scanStatus: ++lists < 2 ? 'pending' : 'clean' })],
      }),
    );
    renderApp(fake);
    expect(await screen.findByText('Scanning')).toBeTruthy();
    await waitFor(() => expect(screen.queryByText('Scanning')).toBeNull(), {
      timeout: SCAN_POLL_MS + 2000,
    });
    expect(screen.getByText('new.iso')).toBeTruthy();
    // Nothing pending: no further refreshes.
    await new Promise((resolve) => setTimeout(resolve, SCAN_POLL_MS + 500));
    expect(lists).toBe(2);
  });

  it('creates folders and reports name clashes', async () => {
    let attempt = 0;
    fake.on('POST /cloud-api/v1/folders', () =>
      ++attempt === 1 ? problem('name_taken', 409) : json(folder, 201),
    );
    renderApp(fake);
    await userEvent.click(await screen.findByRole('button', { name: 'New folder' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText(/Folder name/), 'Projects');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(
      await within(dialog).findByText('An item with this name already exists here.'),
    ).toBeTruthy();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(fake.last('POST /cloud-api/v1/folders')!.body).toEqual({
      parentId: ROOT,
      name: 'Projects',
    });
  });

  it('uploads files with tus using a fresh Cloud token and reports failures', async () => {
    renderApp(fake);
    const input = await screen.findByLabelText('Upload files', { selector: 'input' });
    await userEvent.upload(input, [new File(['hello'], 'hello.txt', { type: 'text/plain' })]);
    await waitFor(() => expect(tus.started).toHaveLength(1));
    expect(tus.started[0]!.options.metadata).toEqual({
      filename: 'hello.txt',
      filetype: 'text/plain',
      parentId: ROOT,
    });
    expect(tus.started[0]!.options.endpoint).toMatch(/\/cloud-api\/v1\/uploads$/);
    await waitFor(() => expect(tus.started[0]!.headers.Authorization).toBe('Bearer cloud-token-1'));
    expect(await screen.findByText('hello.txt uploaded')).toBeTruthy();
    tus.fail = true;
    await userEvent.upload(input, [new File(['x'], 'broken.bin')]);
    expect(await screen.findByText('connection lost')).toBeTruthy();
    expect(screen.getByText('Uploading broken.bin')).toBeTruthy();
  });

  it('downloads through signed links, renames, moves, deletes and shows versions', async () => {
    const file = node();
    let items = [folder, file];
    fake.on('GET /cloud-api/v1/nodes/{id}/children', (_r, url) =>
      json({ items: url.pathname.includes(ROOT) ? items : [] }),
    );
    fake.on('GET /cloud-api/v1/nodes/{id}', (_r, url) =>
      json(
        url.pathname.includes(ROOT)
          ? { ...rootNode, path: [] }
          : { ...folder, path: [{ id: ROOT, name: '' }] },
      ),
    );
    fake.on('POST /cloud-api/v1/files/{id}/link', (_r, url) =>
      json({
        url: `https://cloud.test/dl?v=${url.searchParams.get('versionId') ?? 'current'}`,
        expiresAt: '2026-09-02T10:05:00.000Z',
      }),
    );
    fake.on('PATCH /cloud-api/v1/nodes/{id}', async (request) => {
      const body = (await request.json()) as { name?: string; parentId?: string };
      if (body.parentId) items = [folder];
      else items = [folder, { ...file, name: body.name! }];
      return json(items.at(-1));
    });
    fake.on('DELETE /cloud-api/v1/nodes/{id}', () => {
      items = [];
      return new Response(null, { status: 204 });
    });
    fake.on('GET /cloud-api/v1/files/{id}/versions', () =>
      json({
        items: [
          {
            id: 'v2',
            versionNo: 2,
            size: 10,
            sha256: null,
            scanStatus: 'clean',
            current: true,
            createdAt: '2026-09-02T10:00:00.000Z',
          },
          {
            id: 'v1',
            versionNo: 1,
            size: 8,
            sha256: null,
            scanStatus: 'clean',
            current: false,
            createdAt: '2026-09-01T10:00:00.000Z',
          },
        ],
      }),
    );
    fake.on('POST /cloud-api/v1/files/{id}/versions/{versionId}/restore', () => json(file, 201));
    renderApp(fake);
    const actions = async () =>
      userEvent.click(await screen.findByRole('button', { name: 'Actions for report.pdf' }));

    await actions();
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Download' }));
    await waitFor(() => expect(assign).toHaveBeenCalledWith('https://cloud.test/dl?v=current'));

    await actions();
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Versions' }));
    let dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Current')).toBeTruthy();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Restore' }));
    await userEvent.click(within(dialog).getAllByRole('button', { name: 'Download' })[1]!);
    await waitFor(() => expect(assign).toHaveBeenCalledWith('https://cloud.test/dl?v=v1'));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Close' }));

    await actions();
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Rename' }));
    dialog = await screen.findByRole('dialog');
    const field = within(dialog).getByLabelText(/New name/);
    await userEvent.clear(field);
    await userEvent.type(field, 'final.pdf');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('final.pdf')).toBeTruthy();

    await userEvent.click(await screen.findByRole('button', { name: 'Actions for final.pdf' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Move' }));
    dialog = await screen.findByRole('dialog');
    await userEvent.click(await within(dialog).findByRole('button', { name: /Projects/ }));
    await userEvent.click(await within(dialog).findByRole('button', { name: '..' }));
    await userEvent.click(await within(dialog).findByRole('button', { name: /Projects/ }));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Move here' }));
    await waitFor(() => expect(screen.queryByText('final.pdf')).toBeNull());
    expect(fake.last('PATCH /cloud-api/v1/nodes/{id}')!.body).toEqual({ parentId: FOLDER });

    await userEvent.click(await screen.findByRole('button', { name: 'Actions for Projects' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Move to trash' }));
    expect(await screen.findByText('This folder is empty')).toBeTruthy();
  });

  it('closes the actions menu with Escape', async () => {
    fake.on('GET /cloud-api/v1/nodes/{id}/children', () => json({ items: [node()] }));
    renderApp(fake);
    await userEvent.click(await screen.findByRole('button', { name: 'Actions for report.pdf' }));
    expect(await screen.findByRole('menu')).toBeTruthy();
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
  });

  it('reports download failures such as blocked files', async () => {
    fake.on('GET /cloud-api/v1/nodes/{id}/children', () => json({ items: [node()] }));
    fake.on('POST /cloud-api/v1/files/{id}/link', () => problem('file_infected', 403));
    renderApp(fake);
    await userEvent.click(await screen.findByRole('button', { name: 'Actions for report.pdf' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Download' }));
    expect(await screen.findByText('The antivirus scan found malware in this file.')).toBeTruthy();
  });
});

describe('sharing', () => {
  it('creates password-protected links, copies them and revokes them', async () => {
    let links: unknown[] = [];
    fake.on('GET /cloud-api/v1/nodes/{id}/children', () => json({ items: [node()] }));
    fake.on('GET /cloud-api/v1/nodes/{id}/shares', () => json({ items: links }));
    fake.on('POST /cloud-api/v1/nodes/{id}/shares', async (request) => {
      const body = (await request.json()) as {
        permission: string;
        password?: string;
        expiresAt?: string;
      };
      if (body.password === 'short')
        return problem('validation_failed', 422, {
          errors: [{ pointer: '/password', detail: 'Too short' }],
        });
      const share = {
        id: 's1',
        nodeId: 'n',
        permission: body.permission,
        passwordProtected: Boolean(body.password),
        expiresAt: body.expiresAt ?? null,
        createdAt: '2026-09-01T10:00:00.000Z',
      };
      links = [share];
      return json({ ...share, url: 'https://my.test/cloud/s/tok', token: 'tok' }, 201);
    });
    fake.on('DELETE /cloud-api/v1/shares/{id}', () => {
      links = [];
      return new Response(null, { status: 204 });
    });
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn(async () => undefined) },
      configurable: true,
    });
    renderApp(fake);
    await userEvent.click(await screen.findByRole('button', { name: 'Actions for report.pdf' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Share' }));
    const dialog = await screen.findByRole('dialog');
    expect(await within(dialog).findByText('No active links')).toBeTruthy();
    await userEvent.selectOptions(
      within(dialog).getByLabelText(/People with the link can/),
      'download',
    );
    await userEvent.type(within(dialog).getByLabelText(/Password/), 'short');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Create link' }));
    expect(await within(dialog).findByText('Too short')).toBeTruthy();
    await userEvent.type(within(dialog).getByLabelText(/Password/), ' but longer');
    await userEvent.type(within(dialog).getByLabelText(/Expires/), '2030-01-01T10:00');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Create link' }));
    expect(await within(dialog).findByText('https://my.test/cloud/s/tok')).toBeTruthy();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Copy' }));
    expect(await within(dialog).findByRole('button', { name: 'Copied' })).toBeTruthy();
    expect(within(dialog).getByText('Password', { selector: '.nx-badge' })).toBeTruthy();
    expect(within(dialog).getByText(/^Until /)).toBeTruthy();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Remove link' }));
    expect(await within(dialog).findByText('No active links')).toBeTruthy();
  });
});
