import { AppError } from './errors.js';

export const MAX_EVIDENCE_FILES = 5;
export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_VIDEO_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB

export interface VerifiedFileType {
  mimeType: string;
  extension: string;
  kind: 'image' | 'video';
  maxBytes: number;
}

const SAFE_MP4_BRANDS = new Set(['isom', 'iso2', 'mp41', 'mp42', 'avc1', 'M4V ', 'qt  ']);

/**
 * Detects real file type strictly by inspecting magic-byte signatures.
 * Never trusts file extensions or client-supplied Content-Type headers.
 */
export function detectVerifiedFileType(buffer: Buffer): VerifiedFileType | null {
  if (buffer.length < 12) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return {
      mimeType: 'image/jpeg',
      extension: '.jpg',
      kind: 'image',
      maxBytes: MAX_IMAGE_SIZE_BYTES,
    };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return {
      mimeType: 'image/png',
      extension: '.png',
      kind: 'image',
      maxBytes: MAX_IMAGE_SIZE_BYTES,
    };
  }

  // WebP: "RIFF"...."WEBP"
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return {
      mimeType: 'image/webp',
      extension: '.webp',
      kind: 'image',
      maxBytes: MAX_IMAGE_SIZE_BYTES,
    };
  }

  // GIF: "GIF87a" or "GIF89a"
  const gifHeader = buffer.subarray(0, 6).toString('ascii');
  if (gifHeader === 'GIF87a' || gifHeader === 'GIF89a') {
    return {
      mimeType: 'image/gif',
      extension: '.gif',
      kind: 'image',
      maxBytes: MAX_IMAGE_SIZE_BYTES,
    };
  }

  // MP4 / MOV: "ftyp" at offset 4 with allowed brand
  if (buffer.subarray(4, 8).toString('ascii') === 'ftyp') {
    const brand = buffer.subarray(8, 12).toString('ascii');
    if (SAFE_MP4_BRANDS.has(brand)) {
      return {
        mimeType: brand === 'qt  ' ? 'video/quicktime' : 'video/mp4',
        extension: brand === 'qt  ' ? '.mov' : '.mp4',
        kind: 'video',
        maxBytes: MAX_VIDEO_SIZE_BYTES,
      };
    }
  }

  // WebM: EBML header 1A 45 DF A3
  if (
    buffer[0] === 0x1a &&
    buffer[1] === 0x45 &&
    buffer[2] === 0xdf &&
    buffer[3] === 0xa3
  ) {
    return {
      mimeType: 'video/webm',
      extension: '.webm',
      kind: 'video',
      maxBytes: MAX_VIDEO_SIZE_BYTES,
    };
  }

  return null;
}

/**
 * Sanitizes an uploaded filename for display metadata only.
 * Strips directory paths, null bytes, and unsafe characters.
 */
export function sanitizeDisplayFilename(filename: string): string {
  const withoutPath = filename.replace(/^.*[/\\]/, '');
  const cleaned = withoutPath
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f<>:"/\\|?*]+/g, '_')
    .trim();
  const safe = cleaned || 'evidence-file';
  return safe.length > 180 ? safe.slice(safe.length - 180) : safe;
}

/**
 * Validates an uploaded buffer by actual magic-byte signature and per-type size cap.
 */
export function validateEvidenceFile(file: {
  originalname: string;
  buffer: Buffer;
  size: number;
}): { verified: VerifiedFileType; sanitizedFilename: string } {
  const sanitizedFilename = sanitizeDisplayFilename(file.originalname);

  const verified = detectVerifiedFileType(file.buffer);
  if (!verified) {
    throw new AppError(
      400,
      'INVALID_FILE_TYPE',
      `"${sanitizedFilename}" is not a supported image or video format. Allowed types: JPEG, PNG, WebP, GIF, MP4, MOV, WebM.`,
    );
  }

  if (file.buffer.length > verified.maxBytes) {
    const limitMb = Math.round(verified.maxBytes / (1024 * 1024));
    throw new AppError(
      413,
      'FILE_TOO_LARGE',
      `"${sanitizedFilename}" exceeds the ${limitMb} MB limit for ${verified.kind} files.`,
    );
  }

  return { verified, sanitizedFilename };
}
