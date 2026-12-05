// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/mailboxes/export.test.ts
// Responsibility:   Implements export.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createHarness, type Harness, userToken } from '../test-support/harness.js';
import { asctime, formatMboxMessage, MailboxExportService } from './export.service.js';

let h: Harness;
const api = () => request(h.app.getHttpServer());
const asOwner = () => ({ authorization: `Bearer ${userToken('user-1')}` });

/** The export as text: superagent does not buffer `application/mbox` on its own. */
const download = (id: string, headers: Record<string, string> = asOwner()) =>
  api()
    .get(`/v1/me/mailboxes/${id}/export`)
    .set(headers)
    .buffer(true)
    .parse((response, done) => {
      let data = '';
      response.setEncoding('utf8');
      response.on('data', (chunk: string) => {
        data += chunk;
      });
      response.on('end', () => {
        done(null, data);
      });
    });

beforeEach(async () => {
  h = await createHarness({ SELF_SERVICE_DOMAINS: 'example.com' });
  await api().post('/v1/domains').set(h.auth).send({ name: 'example.com' }).expect(201);
});
afterEach(async () => {
  await h.app.close();
});

async function mailbox(owner = 'user-1'): Promise<{ id: string; address: string }> {
  const response = await api()
    .post('/v1/mailboxes')
    .set(h.auth)
    .send({ localPart: `jan.${owner}`, domain: 'example.com', ownerSubject: owner })
    .expect(201);
  return response.body as { id: string; address: string };
}

function seed(
  accountId: string,
  messages: { id: string; raw: string; receivedAt: string; folder: string }[],
) {
  h.stalwart.folders.set(
    accountId,
    new Map([
      ['inbox', 'Inbox'],
      ['sub', 'Inbox/Projekty'],
    ]),
  );
  h.stalwart.messages.set(
    accountId,
    messages.map((message) => ({
      id: message.id,
      blobId: `blob-${message.id}`,
      receivedAt: message.receivedAt,
      subject: '',
      mailboxIds: [message.folder],
      keywords: ['$seen'],
      attachments: [],
      raw: message.raw,
    })),
  );
  for (const message of messages)
    h.stalwart.blobs.set(`blob-${message.id}`, Buffer.from(message.raw, 'latin1'));
}

describe('mbox formatting', () => {
  it('writes the separator in asctime form, quotes From lines and ends every message with a blank line', () => {
    const raw = Buffer.from('Subject: Hi\r\n\r\nFrom the desk\r\n>From quoted\r\nbye', 'latin1');
    const text = formatMboxMessage(raw, {
      receivedAt: '2026-10-01T09:05:07Z',
      folders: ['Inbox', 'Projekty/Żółw'],
      keywords: ['$seen', '$flagged'],
    }).toString('utf8');
    expect(text).toBe(
      [
        'From MAILER-DAEMON Thu Oct  1 09:05:07 2026',
        'X-Nexus-Folder: Inbox, Projekty/Żółw',
        'X-Nexus-Keywords: $seen $flagged',
        'Subject: Hi',
        '',
        '>From the desk',
        '>>From quoted',
        'bye',
        '',
        '',
      ].join('\n'),
    );
  });

  it('keeps message bytes above ASCII intact and tolerates an invalid date and newlines in names', () => {
    const raw = Buffer.from([0x53, 0x3a, 0x20, 0xe9, 0x0a]);
    const out = formatMboxMessage(raw, { receivedAt: 'nonsense', folders: ['a\nb'], keywords: [] });
    expect(out.toString('latin1')).toContain('S: é\n\n');
    expect(out.toString('utf8').split('\n')[0]).toBe('From MAILER-DAEMON Thu Jan  1 00:00:00 1970');
    expect(out.toString('utf8')).toContain('X-Nexus-Folder: a b\n');
  });

  it('formats dates with a padded day and month names', () => {
    expect(asctime(new Date('2026-12-25T23:59:59Z'))).toBe('Fri Dec 25 23:59:59 2026');
  });
});

describe('mailbox export', () => {
  it('streams all messages oldest first with their folders as one mbox file', async () => {
    const { id } = await mailbox();
    seed(id, [
      { id: 'e1', raw: 'Subject: One\r\n\r\nFirst\r\n', receivedAt: '2026-10-01T09:00:00Z', folder: 'inbox' },
      {
        id: 'e2',
        raw: 'Subject: Two\r\n\r\nFrom nobody\r\n',
        receivedAt: '2026-10-02T09:00:00Z',
        folder: 'sub',
      },
    ]);
    const response = await download(id).expect(200);
    expect(response.headers['content-type']).toContain('application/mbox');
    expect(response.headers['content-disposition']).toBe(
      'attachment; filename="jan.user-1@example.com.mbox"',
    );
    expect(response.headers['cache-control']).toBe('no-store');
    expect(response.body as string).toBe(
      [
        'From MAILER-DAEMON Thu Oct  1 09:00:00 2026',
        'X-Nexus-Folder: Inbox',
        'X-Nexus-Keywords: $seen',
        'Subject: One',
        '',
        'First',
        '',
        'From MAILER-DAEMON Fri Oct  2 09:00:00 2026',
        'X-Nexus-Folder: Inbox/Projekty',
        'X-Nexus-Keywords: $seen',
        'Subject: Two',
        '',
        '>From nobody',
        '',
        '',
      ].join('\n'),
    );
    const audit = await h.pool.query<{ actor: string; action: string }>(
      "SELECT actor, action FROM audit_log WHERE action = 'mailbox.export'",
    );
    expect(audit.rows).toEqual([{ actor: 'user-1', action: 'mailbox.export' }]);
  });

  it('exports an empty mailbox as an empty file and pages through more messages than one page', async () => {
    const { id } = await mailbox();
    const empty = await download(id).expect(200);
    expect(empty.body as string).toBe('');
    seed(
      id,
      Array.from({ length: 120 }, (_, index) => ({
        id: `m${index}`,
        raw: `Subject: ${index}\r\n\r\nbody\r\n`,
        receivedAt: '2026-10-01T09:00:00Z',
        folder: 'inbox',
      })),
    );
    const full = await download(id).expect(200);
    expect((full.body as string).match(/^From MAILER-DAEMON /gm)).toHaveLength(120);
  });

  it('answers as if the mailbox did not exist for anyone but its owner', async () => {
    const { id } = await mailbox();
    const other = { authorization: `Bearer ${userToken('user-2')}` };
    expect((await api().get(`/v1/me/mailboxes/${id}/export`).set(other).expect(404)).body.type).toContain(
      'mailbox-not-found',
    );
    await api().get('/v1/me/mailboxes/unknown/export').set(asOwner()).expect(404);
    await api().get(`/v1/me/mailboxes/${id}/export`).expect(401);
  });

  it('refuses a second export of the same mailbox while one is running', async () => {
    const { id } = await mailbox();
    seed(id, [{ id: 'e1', raw: 'x', receivedAt: '2026-10-01T09:00:00Z', folder: 'inbox' }]);
    const exports = h.app.get(MailboxExportService);
    const first = await exports.open(id, 'user-1');
    const running = first.chunks();
    await running.next();
    await expect(exports.open(id, 'user-1')).rejects.toMatchObject({
      status: 409,
      type: 'export-in-progress',
    });
    await running.return(Buffer.alloc(0));
    await expect(exports.open(id, 'user-1')).resolves.toBeDefined();
  });

  it('aborts the download when the mail server fails while streaming', async () => {
    const { id } = await mailbox();
    seed(id, [{ id: 'e1', raw: 'x', receivedAt: '2026-10-01T09:00:00Z', folder: 'inbox' }]);
    h.stalwart.blobs.delete('blob-e1');
    await api()
      .get(`/v1/me/mailboxes/${id}/export`)
      .set(asOwner())
      .buffer(true)
      .then(
        () => {
          throw new Error('the download should have been aborted');
        },
        (error: unknown) => {
          expect(error).toBeDefined();
        },
      );
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
