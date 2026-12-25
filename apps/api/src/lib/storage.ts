import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { env } from '../config/env.js';
import { safeEqual } from './crypto.js';

export interface StoredObjectResult {
  storageKey: string;
  sha256: string;
  sizeBytes: number;
}

export interface PrivateStorage {
  saveObject(buffer: Buffer, extension: string): Promise<StoredObjectResult>;
  readObject(storageKey: string): Promise<Buffer>;
  deleteObject(storageKey: string): Promise<void>;
}

/**
 * Local private disk storage kept outside any public web directory.
 * Never mounted via `express.static`.
 * Can be swapped for private S3 / Supabase Storage without changing service logic.
 */
export class LocalPrivateStorage implements PrivateStorage {
  private readonly baseDir: string;

  constructor(baseDir: string = env.PRIVATE_STORAGE_DIR) {
    this.baseDir = path.resolve(baseDir);
  }

  private resolveSafePath(storageKey: string): string {
    const normalized = storageKey.replace(/^[/\\]+/, '');
    const resolved = path.resolve(this.baseDir, normalized);
    if (!resolved.startsWith(this.baseDir + path.sep)) {
      throw new Error('Invalid storage key path traversal attempt blocked.');
    }
    return resolved;
  }

  async saveObject(buffer: Buffer, extension: string): Promise<StoredObjectResult> {
    const safeExt = extension.startsWith('.') ? extension : `.${extension}`;
    const storageKey = `evidence/${crypto.randomUUID()}${safeExt}`;
    const fullPath = this.resolveSafePath(storageKey);

    await fs.mkdir(path.dirname(fullPath), { recursive: true });
    await fs.writeFile(fullPath, buffer);

    const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');

    return {
      storageKey,
      sha256,
      sizeBytes: buffer.length,
    };
  }

  async readObject(storageKey: string): Promise<Buffer> {
    const fullPath = this.resolveSafePath(storageKey);
    return fs.readFile(fullPath);
  }

  async deleteObject(storageKey: string): Promise<void> {
    const fullPath = this.resolveSafePath(storageKey);
    await fs.unlink(fullPath).catch(() => undefined);
  }
}

const SIGNED_URL_TTL_SECONDS = 300; // 5 minutes

export function createSignedEvidenceToken(
  evidenceId: string,
  userId: string,
  ttlSeconds: number = SIGNED_URL_TTL_SECONDS,
): { expires: number; signature: string } {
  const expires = Math.floor(Date.now() / 1000) + ttlSeconds;
  const payload = `${evidenceId}:${userId}:${expires}`;
  const signature = crypto
    .createHmac('sha256', env.evidenceSigningSecret)
    .update(payload)
    .digest('base64url');

  return { expires, signature };
}

export function verifySignedEvidenceToken(params: {
  evidenceId: string;
  userId: string;
  expires: number;
  signature: string;
}): boolean {
  const nowSeconds = Math.floor(Date.now() / 1000);
  if (!Number.isFinite(params.expires) || params.expires < nowSeconds) {
    return false;
  }

  const payload = `${params.evidenceId}:${params.userId}:${params.expires}`;
  const expected = crypto
    .createHmac('sha256', env.evidenceSigningSecret)
    .update(payload)
    .digest('base64url');

  return safeEqual(expected, params.signature);
}
