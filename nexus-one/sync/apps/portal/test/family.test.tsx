import { cleanup, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { parseHosts } from '../src/pages/FamilySection';
import { FakeApi, json, problem, renderApp } from './support';

let fake: FakeApi;
beforeEach(() => {
  fake = new FakeApi();
  fake.on('GET /v1/me/sync', () => json({ types: [] }));
});
afterEach(() => cleanup());

const CHILD = {
  accountId: '01890000-0000-7000-8000-0000000000c1',
  email: 'kid@example.com',
  displayName: 'Kid',
  filter: { mode: 'blocklist', allowedHosts: [], blockedHosts: ['games.example'] },
};

describe('family section', () => {
  it('parses hosts typed one per line', () => {
    expect(parseHosts(' a.example\n\nb.example, c.example ')).toEqual([
      'a.example',
      'b.example',
      'c.example',
    ]);
  });

  it('invites a child and edits the filter', async () => {
    let children = [CHILD];
    fake.on('GET /v1/me/family/children', () => json({ items: children }));
    fake.on('GET /v1/me/family/parents', () => json({ items: [] }));
    fake.on('POST /v1/me/family/invites', () =>
      json({ code: 'ABCDEFGH23', expiresAt: '2030-01-01T00:00:00.000Z' }, 201),
    );
    fake.on('PUT /v1/me/family/children/{childId}/filter', () =>
      json({ mode: 'allowlist', allowedHosts: ['kids.example'], blockedHosts: [] }),
    );
    fake.on('DELETE /v1/me/family/children/{childId}', () => {
      children = [];
      return new Response(null, { status: 204 });
    });
    renderApp(fake, '/privacy');
    const card = await screen.findByRole('form', { name: 'Kid' });
    expect(within(card).getByLabelText('Sites (one per line)')).toHaveProperty(
      'value',
      'games.example',
    );

    await userEvent.click(screen.getByRole('button', { name: 'Invite a child' }));
    expect(await screen.findByText(/ABCDEFGH23/)).toBeTruthy();

    await userEvent.selectOptions(within(card).getByLabelText('Filtering'), 'allowlist');
    const hosts = within(card).getByLabelText('Sites (one per line)');
    await userEvent.clear(hosts);
    await userEvent.type(hosts, 'https://www.kids.example/');
    await userEvent.click(within(card).getByRole('button', { name: 'Save filter' }));
    expect(await within(card).findByText(/Filter saved/)).toBeTruthy();
    expect(fake.last(`PUT /v1/me/family/children/${CHILD.accountId}/filter`)!.body).toEqual({
      mode: 'allowlist',
      allowedHosts: ['https://www.kids.example/'],
      blockedHosts: [],
    });
    expect(hosts).toHaveProperty('value', 'kids.example');

    await userEvent.click(within(card).getByRole('button', { name: 'Remove' }));
    expect(await screen.findByText('No children linked yet')).toBeTruthy();
  });

  it('joins a family with a code and shows the parents', async () => {
    let parents: { accountId: string; displayName: string }[] = [];
    fake.on('GET /v1/me/family/children', () => json({ items: [] }));
    fake.on('GET /v1/me/family/parents', () => json({ items: parents }));
    let attempts = 0;
    fake.on('POST /v1/me/family/accept', () => {
      attempts += 1;
      if (attempts === 1) return problem('not_found', 404);
      parents = [{ accountId: CHILD.accountId, displayName: 'Mum' }];
      return new Response(null, { status: 204 });
    });
    renderApp(fake, '/privacy');
    const code = await screen.findByLabelText('Code from your parent');
    await userEvent.type(code, 'abcdefgh23');
    await userEvent.click(screen.getByRole('button', { name: 'Join a family' }));
    await waitFor(() => expect(attempts).toBe(1));
    await userEvent.click(screen.getByRole('button', { name: 'Join a family' }));
    expect(await screen.findByText('Your account is now supervised.')).toBeTruthy();
    expect(await screen.findByText('Supervised by Mum')).toBeTruthy();
    expect(fake.last('POST /v1/me/family/accept')!.body).toEqual({ code: 'abcdefgh23' });
  });
});
