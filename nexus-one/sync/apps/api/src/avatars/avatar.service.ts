import { Inject, Injectable } from '@nestjs/common';
import { DomainError, NotFoundError, ValidationError } from '@nexus/service-kit';
import sharp from 'sharp';
import { z } from 'zod';
import { AccountsService } from '../accounts/accounts.service.js';
import { ACCOUNT_CONFIG, type AccountConfig } from '../config.js';
import { ServiceClient } from '../internal/service-client.js';

export const MAX_AVATAR_BYTES = 5 * 1024 * 1024;
export const AVATAR_SIZE = 512;
const ACCEPTED_FORMATS = new Set(['jpeg', 'png', 'webp', 'avif', 'gif']);
const MAX_DIMENSION = 8192;

/**
 * Avatar pipeline: decode with a pixel limit (decompression bombs), honour EXIF orientation,
 * crop to a square, re-encode to WebP — re-encoding drops EXIF/GPS and any embedded payload —
 * and store the result in Nexus Cloud.
 */
@Injectable()
export class AvatarService {
  constructor(
    @Inject(ACCOUNT_CONFIG) private readonly config: AccountConfig,
    private readonly accounts: AccountsService,
    private readonly services: ServiceClient,
  ) {}

  async process(input: Buffer): Promise<Buffer> {
    if (input.length > MAX_AVATAR_BYTES)
      throw new ValidationError([{ pointer: '/file', detail: 'Image must be at most 5 MB' }]);
    let metadata;
    try {
      metadata = await sharp(input, { limitInputPixels: MAX_DIMENSION * MAX_DIMENSION }).metadata();
    } catch {
      throw new ValidationError([{ pointer: '/file', detail: 'File is not a supported image' }]);
    }
    if (!metadata.format || !ACCEPTED_FORMATS.has(metadata.format))
      throw new ValidationError([{ pointer: '/file', detail: 'Use JPEG, PNG, WebP, AVIF or GIF' }]);
    if ((metadata.width ?? 0) > MAX_DIMENSION || (metadata.height ?? 0) > MAX_DIMENSION)
      throw new ValidationError([{ pointer: '/file', detail: 'Image dimensions are too large' }]);
    return sharp(input, { limitInputPixels: MAX_DIMENSION * MAX_DIMENSION, animated: false })
      .rotate()
      .resize(AVATAR_SIZE, AVATAR_SIZE, { fit: 'cover', position: 'attention' })
      .webp({ quality: 85 })
      .toBuffer();
  }

  async upload(accountId: string, input: Buffer): Promise<{ avatarFileId: string }> {
    const image = await this.process(input);
    const response = await this.services.request(
      'cloud',
      'PUT',
      '/v1/internal/avatars',
      accountId,
      { contentType: 'image/webp', data: image },
    );
    if (!response.ok)
      throw new DomainError(
        'avatar_storage_failed',
        502,
        'Could not store the avatar',
        `Nexus Cloud answered ${response.status}`,
      );
    const parsed = z
      .object({ fileId: z.uuid() })
      .safeParse(await response.json().catch(() => undefined));
    if (!parsed.success)
      throw new DomainError(
        'avatar_storage_failed',
        502,
        'Could not store the avatar',
        'Unexpected response from Nexus Cloud',
      );
    const { fileId } = parsed.data;
    await this.accounts.setAvatar(accountId, fileId);
    return { avatarFileId: fileId };
  }

  async remove(accountId: string): Promise<void> {
    const response = await this.services.request(
      'cloud',
      'DELETE',
      '/v1/internal/avatars',
      accountId,
    );
    if (!response.ok && response.status !== 404)
      throw new DomainError('avatar_storage_failed', 502, 'Could not remove the avatar');
    await this.accounts.setAvatar(accountId, null);
  }

  async publicUrl(accountId: string): Promise<string> {
    const account = await this.accounts.findById(accountId);
    if (!account.avatarFileId) throw new NotFoundError('Avatar');
    return `${this.config.CLOUD_PUBLIC_URL}/v1/public/avatars/${accountId}?v=${account.avatarFileId}`;
  }
}
