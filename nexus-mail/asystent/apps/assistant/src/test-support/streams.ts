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
