// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { messages } from '../i18n/messages';
import { GroupManager, parseMembers } from './group-manager';

const t = messages('pl');

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('group manager', () => {
  it('parses members typed on lines or separated by commas', () => {
    expect(parseMembers(' a@x.pl,\nb@x.pl; ;c@x.pl\n')).toEqual(['a@x.pl', 'b@x.pl', 'c@x.pl']);
  });

  it('lists, creates, edits and deletes groups', async () => {
    let groups = [{ id: 'g 1', address: 'rodzina@example.com', recipients: ['a@x.pl'] }];
    const calls: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn<typeof fetch>((input, init) => {
        const method = init?.method ?? 'GET';
        calls.push(`${method} ${String(input)} ${typeof init?.body === 'string' ? init.body : ''}`.trim());
        if (method === 'POST' && calls.filter((call) => call.startsWith('POST')).length > 1)
          return Promise.resolve(Response.json({ title: 'Group limit reached' }, { status: 409 }));
        if (method === 'DELETE') groups = [];
        return Promise.resolve(method === 'GET' ? Response.json(groups) : Response.json({}));
      }),
    );
    render(<GroupManager t={t} domains={['example.com', 'example.net']} />);
    expect(await screen.findByText('rodzina@example.com')).toBeTruthy();

    const members = screen.getAllByLabelText(t.members)[0]!;
    fireEvent.blur(members, { target: { value: 'a@x.pl\nb@x.pl' } });
    await waitFor(() => {
      expect(calls).toContain('PUT /ustawienia/api/groups/g%201 {"recipients":["a@x.pl","b@x.pl"]}');
    });

    fireEvent.change(screen.getByLabelText(t.groupName), { target: { value: 'znajomi' } });
    fireEvent.change(screen.getByLabelText(t.domain), { target: { value: 'example.net' } });
    fireEvent.change(screen.getAllByLabelText(t.members)[1]!, { target: { value: 'c@x.pl' } });
    fireEvent.click(screen.getByRole('button', { name: t.createGroup }));
    await waitFor(() => {
      expect(calls).toContain(
        'POST /ustawienia/api/groups {"localPart":"znajomi","domain":"example.net","recipients":["c@x.pl"]}',
      );
    });
    await waitFor(() => {
      expect((screen.getByLabelText(t.groupName) as HTMLInputElement).value).toBe('');
    });

    fireEvent.change(screen.getByLabelText(t.groupName), { target: { value: 'trzecia' } });
    fireEvent.click(screen.getByRole('button', { name: t.createGroup }));
    expect(await screen.findByText('Group limit reached')).toBeTruthy();
    expect((screen.getByLabelText(t.groupName) as HTMLInputElement).value).toBe('trzecia');

    fireEvent.click(screen.getByRole('button', { name: t.deleteGroup }));
    await waitFor(() => {
      expect(screen.queryByText('rodzina@example.com')).toBeNull();
    });
  });

  it('shows no groups when they cannot be read and reports errors without a title', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn<typeof fetch>((_input, init) =>
        Promise.resolve(
          init?.method === 'POST' ? new Response('x', { status: 500 }) : new Response(null, { status: 401 }),
        ),
      ),
    );
    render(<GroupManager t={t} domains={[]} />);
    fireEvent.click(screen.getByRole('button', { name: t.createGroup }));
    expect(await screen.findByText('HTTP 500')).toBeTruthy();
    expect(screen.queryAllByRole('listitem')).toHaveLength(0);
  });
});
