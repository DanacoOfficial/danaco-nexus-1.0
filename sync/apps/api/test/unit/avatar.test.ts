import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import type { AccountsService } from '../../src/accounts/accounts.service';
import { AvatarService, MAX_AVATAR_BYTES } from '../../src/avatars/avatar.service';
import type { AccountConfig } from '../../src/config';
import type { ServiceClient } from '../../src/internal/service-client';

/** Cloud answers are scripted per test; the account store only records the stored file id. */
function service(answer: () => Response) {
  const stored: (string | null)[] = [];
  const accounts = {
    setAvatar: async (_id: string, fileId: string | null) => void stored.push(fileId),
  } as unknown as AccountsService;
  const services = { request: async () => answer() } as unknown as ServiceClient;
  return {
    avatars: new AvatarService(
      { CLOUD_PUBLIC_URL: 'https://cloud.test' } as AccountConfig,
      accounts,
      services,
    ),
    stored,
  };
}

const png = (width: number, height: number) =>
  sharp({ create: { width, height, channels: 3, background: '#000' } })
    .png()
    .toBuffer();

describe('AvatarService', () => {
  it('rejects oversized input before decoding', async () => {
    const { avatars } = service(() => new Response(null));
    await expect(avatars.process(Buffer.alloc(MAX_AVATAR_BYTES + 1))).rejects.toMatchObject({
      fieldErrors: [{ detail: 'Image must be at most 5 MB' }],
    });
  });

  it('rejects images wider or taller than 8192 px', async () => {
    const { avatars } = service(() => new Response(null));
    await expect(avatars.process(await png(8200, 1))).rejects.toMatchObject({
      fieldErrors: [{ detail: 'Image dimensions are too large' }],
    });
    await expect(avatars.process(await png(1, 8200))).rejects.toMatchObject({
      fieldErrors: [{ detail: 'Image dimensions are too large' }],
    });
  });

  it('reports Cloud failures and malformed answers as avatar_storage_failed', async () => {
    const image = await png(64, 64);
    await expect(
      service(() => new Response(null, { status: 500 })).avatars.upload('a', image),
    ).rejects.toMatchObject({ code: 'avatar_storage_failed', status: 502 });
    await expect(
      service(() => new Response('not json')).avatars.upload('a', image),
    ).rejects.toMatchObject({ code: 'avatar_storage_failed' });
    await expect(
      service(() => Response.json({ fileId: 'x' })).avatars.upload('a', image),
    ).rejects.toMatchObject({ code: 'avatar_storage_failed' });
  });

  it('treats a missing avatar in Cloud as removed and fails on other errors', async () => {
    const gone = service(() => new Response(null, { status: 404 }));
    await gone.avatars.remove('a');
    expect(gone.stored).toEqual([null]);
    const broken = service(() => new Response(null, { status: 503 }));
    await expect(broken.avatars.remove('a')).rejects.toMatchObject({
      code: 'avatar_storage_failed',
    });
    expect(broken.stored).toEqual([]);
  });
});
