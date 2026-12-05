// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-assistant/src/test-support/streams.ts
// Responsibility:   Implements streams.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
/** A byte stream split at the given points, to exercise chunk boundaries. */
export function bytes(text: string, splits: number[] = []): ReadableStream<Uint8Array> {
  const encoded = new TextEncoder().encode(text);
  const cuts = [0, ...splits, encoded.length];
  return new ReadableStream({
    start(controller) {
      for (let index = 0; index + 1 < cuts.length; index += 1)
        controller.enqueue(encoded.slice(cuts[index], cuts[index + 1]));
      controller.close();
    },
  });
}

export async function all<T>(source: AsyncIterable<T>): Promise<T[]> {
  const items: T[] = [];
  for await (const item of source) items.push(item);
  return items;
}

export function streamResponse(text: string, contentType = 'text/event-stream'): Response {
  return new Response(bytes(text, [7]), { headers: { 'content-type': contentType } });
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
