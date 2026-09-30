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

export interface RecordedRequest {
  url: string;
  headers: Headers;
  body: Record<string, unknown>;
}

/** A fetch that records requests and answers each with the next canned response. */
export function fakeFetch(...responses: (Response | Error)[]): {
  fetch: typeof fetch;
  requests: RecordedRequest[];
} {
  const requests: RecordedRequest[] = [];
  const fetchImpl = (input: string | URL | Request, init: RequestInit = {}) => {
    requests.push({
      url: String(input),
      headers: new Headers(init.headers),
      body: JSON.parse(init.body as string) as Record<string, unknown>,
    });
    const next = responses.shift();
    if (!next) throw new Error('no canned response left');
    return next instanceof Error ? Promise.reject(next) : Promise.resolve(next);
  };
  return { fetch: fetchImpl, requests };
}

export function streamResponse(text: string, contentType = 'text/event-stream'): Response {
  return new Response(bytes(text, [7]), { headers: { 'content-type': contentType } });
}
