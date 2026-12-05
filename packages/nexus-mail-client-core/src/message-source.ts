// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-client-core/src/message-source.ts
// Responsibility:   Implements message-source.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
/** Largest part of a message source an app shows; the whole message is available as an `.eml` file. */
export const SOURCE_LIMIT = 200_000;

/**
 * The text of a message source for the "View source" window: the first {@link SOURCE_LIMIT} bytes, and `note` after
 * them when the message is longer (it tells the person that the whole source is in the `.eml` file).
 */
export function sourceText(bytes: Uint8Array, note: string): string {
  const text = new TextDecoder().decode(bytes.subarray(0, SOURCE_LIMIT));
  return bytes.length > SOURCE_LIMIT ? `${text}\n\n${note}` : text;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
