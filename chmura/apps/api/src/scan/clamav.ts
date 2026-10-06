import { connect } from 'node:net';

export type ScanVerdict =
  | { status: 'clean' }
  | { status: 'infected'; signature: string }
  | { status: 'unscanned'; reason: string };

const CHUNK = 64 * 1024;

/**
 * Scans a byte stream with clamd over the INSTREAM protocol: "zINSTREAM\0", then chunks each
 * prefixed with a 4-byte big-endian length, then a zero-length chunk; clamd answers
 * "stream: OK", "stream: <signature> FOUND" or an error such as the stream size limit.
 */
export async function clamavScan(
  host: string,
  port: number,
  content: AsyncIterable<Uint8Array>,
  timeoutMs = 120_000,
): Promise<ScanVerdict> {
  const socket = connect({ host, port });
  socket.setTimeout(timeoutMs);
  const reply = new Promise<string>((resolve, reject) => {
    const chunks: Buffer[] = [];
    socket.on('data', (data: Buffer) => chunks.push(data));
    socket.on('end', () =>
      resolve(Buffer.concat(chunks).toString('utf8').replace(/\0/g, '').trim()),
    );
    socket.on('timeout', () => socket.destroy(new Error('clamd timed out')));
    socket.on('error', reject);
  });
  const write = (data: Buffer) =>
    new Promise<void>((resolve, reject) =>
      socket.write(data, (error) => (error ? reject(error) : resolve())),
    );
  try {
    await new Promise<void>((resolve, reject) => {
      socket.once('connect', resolve);
      socket.once('error', reject);
    });
    await write(Buffer.from('zINSTREAM\0'));
    for await (const piece of content) {
      for (let offset = 0; offset < piece.length; offset += CHUNK) {
        const slice = Buffer.from(piece.subarray(offset, offset + CHUNK));
        const size = Buffer.alloc(4);
        size.writeUInt32BE(slice.length);
        await write(Buffer.concat([size, slice]));
      }
    }
    await write(Buffer.alloc(4));
  } catch (error) {
    // clamd closes the connection once the stream exceeds StreamMaxLength; its reply explains why.
    const answer = await reply.catch(() => '');
    if (answer) return verdict(answer);
    throw error;
  }
  return verdict(await reply);
}

export function verdict(answer: string): ScanVerdict {
  if (answer.endsWith('OK')) return { status: 'clean' };
  const found = /^stream: (.+) FOUND$/.exec(answer);
  if (found) return { status: 'infected', signature: found[1]! };
  return { status: 'unscanned', reason: answer };
}
