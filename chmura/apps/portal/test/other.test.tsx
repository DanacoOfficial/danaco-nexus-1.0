import { cleanup, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, call } from '../src/api/client';
import { pickLocale, translator } from '../src/i18n';
import { navigation } from '../src/navigation';
import { FakeApi, json, node, problem, renderApp } from './support';

let fake: FakeApi;
beforeEach(() => {
  fake = new FakeApi();
  vi.spyOn(navigation, 'assign').mockImplementation(() => undefined);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('trash', () => {
  it('restores, purges and empties the trash', async () => {
    let items = [
      node({ trashedAt: '2026-09-03T10:00:00.000Z' }),
      node({ id: 'f2', kind: 'folder', name: 'Old', trashedAt: '2026-09-03T10:00:00.000Z' }),
    ];
    fake.on('GET /cloud-api/v1/trash', () => json({ items }));
    fake.on('POST /cloud-api/v1/trash/{id}/restore', (_r, url) => {
      items = items.filter((i) => !url.pathname.includes(`/${i.id}/`));
      return json(node(), 201);
    });
    fake.on('DELETE /cloud-api/v1/trash/{id}', () => {
      items = items.slice(1);
      return new Response(null, { status: 204 });
    });
    fake.on('DELETE /cloud-api/v1/trash', () => {
      items = [];
      return json({ purged: 1 });
    });
    renderApp(fake, '/trash');
    expect(await screen.findByText('report.pdf')).toBeTruthy();
    await userEvent.click(screen.getAllByRole('button', { name: 'Restore' })[0]!);
    await waitFor(() => expect(screen.queryByText('report.pdf')).toBeNull());
    await userEvent.click(screen.getByRole('button', { name: 'Empty trash' }));
    expect(await screen.findByText('Trash is empty')).toBeTruthy();
    items = [node({ trashedAt: '2026-09-03T10:00:00.000Z' })];
    cleanup();
    renderApp(fake, '/trash');
    await userEvent.click(await screen.findByRole('button', { name: 'Delete forever' }));
    expect(await screen.findByText('Trash is empty')).toBeTruthy();
  });
});

describe('backups', () => {
  it('lists, downloads and deletes profile backups', async () => {
    let items = [
      {
        id: 'b1',
        deviceName: 'Laptop',
        profileName: 'Work',
        size: 4096,
        createdAt: '2026-09-01T10:00:00.000Z',
      },
    ];
    fake.on('GET /cloud-api/v1/backups', () => json({ items }));
    fake.on(
      'GET /cloud-api/v1/backups/{id}/content',
      () =>
        new Response(new Blob(['archive']), {
          headers: { 'content-type': 'application/octet-stream' },
        }),
    );
    fake.on('DELETE /cloud-api/v1/backups/{id}', () => {
      items = [];
      return new Response(null, { status: 204 });
    });
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:backup');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);
    renderApp(fake, '/backups');
    expect(await screen.findByText('Work on Laptop')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Download' }));
    await waitFor(() => expect(click).toHaveBeenCalled());
    await userEvent.click(screen.getByRole('button', { name: 'Delete forever' }));
    expect(await screen.findByText('No backups yet')).toBeTruthy();
  });
});

describe('public share page', () => {
  it('unlocks a protected file link and offers the download', async () => {
    fake.on('GET /cloud-api/v1/public/shares/{token}', () =>
      json({
        permission: 'download',
        passwordProtected: true,
        expiresAt: null,
        node: {
          id: 'f1',
          kind: 'file',
          name: 'plan.pdf',
          size: 1024,
          mimeType: 'application/pdf',
          updatedAt: '2026-09-01T10:00:00.000Z',
        },
      }),
    );
    let attempts = 0;
    fake.on('POST /cloud-api/v1/public/shares/{token}/unlock', () =>
      ++attempts === 1
        ? problem('share_password_invalid', 401)
        : json({ grant: 'g-1', expiresAt: '2026-09-01T11:00:00.000Z' }),
    );
    renderApp(fake, '/s/tok');
    expect(await screen.findByRole('heading', { name: 'plan.pdf' })).toBeTruthy();
    await userEvent.type(screen.getByLabelText(/Password/), 'secret');
    await userEvent.click(screen.getByRole('button', { name: 'Open' }));
    expect(await screen.findByText('The password is not correct.')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Open' }));
    const link = await screen.findByRole('link', { name: 'Download' });
    expect(link.getAttribute('href')).toBe(
      `${location.origin}/cloud-api/v1/public/shares/tok/files/f1/content?grant=g-1`,
    );
    expect(fake.requests.some((r) => r.path === '/v1/auth/service-token')).toBe(false);
  });

  it('browses a shared folder', async () => {
    fake.on('GET /cloud-api/v1/public/shares/{token}', () =>
      json({
        permission: 'view',
        passwordProtected: false,
        expiresAt: null,
        node: {
          id: 'd1',
          kind: 'folder',
          name: 'Album',
          size: 0,
          mimeType: null,
          updatedAt: '2026-09-01T10:00:00.000Z',
        },
      }),
    );
    fake.on('GET /cloud-api/v1/public/shares/{token}/items', (_r, url) =>
      json({
        items: url.searchParams.get('folderId')
          ? []
          : [
              node({ id: 'd2', kind: 'folder', name: 'Day 1' }),
              node({ id: 'p1', name: 'photo.jpg' }),
            ],
      }),
    );
    renderApp(fake, '/s/tok');
    expect(await screen.findByText('Folder contents')).toBeTruthy();
    expect((await screen.findByRole('link', { name: 'Download' })).getAttribute('href')).toContain(
      '/files/p1/content',
    );
    await userEvent.click(screen.getByRole('button', { name: /Day 1/ }));
    expect(await screen.findByText('This folder is empty')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: '..' }));
    expect(await screen.findByText(/photo\.jpg/)).toBeTruthy();
  });

  it('replaces a file through an edit link', async () => {
    fake.on('GET /cloud-api/v1/public/shares/{token}', () =>
      json({
        permission: 'edit',
        passwordProtected: false,
        expiresAt: null,
        node: {
          id: 'f1',
          kind: 'file',
          name: 'notes.txt',
          size: 5,
          mimeType: 'text/plain',
          updatedAt: '2026-09-01T10:00:00.000Z',
        },
      }),
    );
    let puts = 0;
    fake.on('PUT /cloud-api/v1/public/shares/{token}/files/{fileId}/content', () =>
      ++puts === 1 ? problem('quota_exceeded', 413) : new Response(null, { status: 204 }),
    );
    renderApp(fake, '/s/tok');
    const input = (await screen.findByLabelText('Upload a new version')) as HTMLInputElement;
    await userEvent.upload(input, new File(['new text'], 'notes.txt', { type: 'text/plain' }));
    await waitFor(() => expect(puts).toBe(1));
    expect(screen.queryByText('New version saved.')).toBeNull();
    await userEvent.upload(input, new File(['newer'], 'notes.txt', { type: 'text/plain' }));
    expect(await screen.findByText('New version saved.')).toBeTruthy();
    const put = fake.requests.find((r) => r.method === 'PUT');
    expect(put?.path).toContain('/v1/public/shares/tok/files/f1/content');
  });

  it('shows view links and missing links', async () => {
    fake.on('GET /cloud-api/v1/public/shares/{token}', (_r, url) =>
      url.pathname.endsWith('/gone')
        ? problem('not_found', 404, { detail: 'Share does not exist' })
        : json({
            permission: 'view',
            passwordProtected: false,
            expiresAt: null,
            node: {
              id: 'f1',
              kind: 'file',
              name: 'a.txt',
              size: 1,
              mimeType: 'text/plain',
              updatedAt: '2026-09-01T10:00:00.000Z',
            },
          }),
    );
    renderApp(fake, '/s/ok');
    expect(await screen.findByRole('link', { name: 'View' })).toBeTruthy();
    cleanup();
    renderApp(fake, '/s/gone');
    expect(await screen.findByText('Share does not exist')).toBeTruthy();
  });
});

describe('helpers', () => {
  it('formats and translates', () => {
    expect(pickLocale(['pl-PL'])).toBe('pl');
    expect(pickLocale(['de'])).toBe('en');
    const pl = translator('pl');
    expect(pl.bytes(1536)).toBe('1,5 KB');
    expect(pl.t('share.title', { name: 'x' })).toBe('Udostępnij: x');
    expect(pl.t('share.title')).toBe('Udostępnij: {name}');
    expect(pl.problem('unknown', 'fallback')).toBe('fallback');
  });

  it('turns transport failures and error pages into ApiError', async () => {
    await expect(call(Promise.reject(new Error('offline')))).rejects.toMatchObject({
      code: 'network_error',
    });
    await expect(
      call(Promise.resolve({ error: 'x', response: new Response(null, { status: 502 }) })),
    ).rejects.toBeInstanceOf(ApiError);
    const error = new ApiError({
      type: 't',
      title: 'T',
      status: 422,
      code: 'validation_failed',
      errors: [{ pointer: '/name', detail: 'Required' }],
    });
    expect(error.field('/name')).toBe('Required');
    expect(error.field('/other')).toBeUndefined();
  });
});
