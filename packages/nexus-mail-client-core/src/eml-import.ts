// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/eml-import.ts
// Responsibility:   Implements eml-import.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { CAPABILITIES, type JmapClient } from '@nexus-mail/jmap-client';

interface ImportResponse {
  created: Record<string, { id: string }> | null;
  notCreated: Record<string, { type: string }> | null;
}

/**
 * Stores a raw RFC 5322 message (an `.eml` file) in a folder as read mail (Email/import, RFC 8621 §4.8):
 * the bytes are uploaded as a blob first, then the server parses and files them.
 */
export async function importMessage(
  client: Pick<JmapClient, 'upload' | 'call'>,
  accountId: string,
  raw: Uint8Array,
  mailboxId: string,
): Promise<string> {
  const { blobId } = await client.upload(accountId, raw, 'message/rfc822');
  const response = await client.call<ImportResponse>(
    'Email/import',
    { accountId, emails: { file: { blobId, mailboxIds: { [mailboxId]: true }, keywords: { $seen: true } } } },
    [CAPABILITIES.mail],
  );
  const created = response.created?.['file'];
  if (!created) {
    const type = response.notCreated?.['file']?.type ?? 'unknown';
    throw new Error(`Message not imported: ${type}`);
  }
  return created.id;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
