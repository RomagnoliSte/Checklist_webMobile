import path from 'node:path';
import {
  EXTENSOES_FOTO_PERMITIDAS,
  MIME_TYPES_FOTO_PERMITIDOS,
} from '@checklist/shared';
import { AppError } from '../errors/app-error.js';

export interface ValidatedImageResult {
  ext: 'jpg' | 'png' | 'webp';
  mime: 'image/jpeg' | 'image/png' | 'image/webp';
}

export interface ImageValidatorService {
  isHeaderAllowed(originalname: string, mimetype: string): boolean;
  validateBuffer(file: {
    originalname: string;
    mimetype: string;
    size: number;
    buffer: Buffer;
  }): ValidatedImageResult;
}

/**
 * Valida uploads de imagens combinando filtro de cabeçalho e verificação real
 * via magic bytes (JPG, PNG, WEBP).
 */
export class MagicBytesImageValidator implements ImageValidatorService {
  private normalizeMimeType(raw?: string): string {
    const base = (raw ?? '').split(';')[0]?.trim().toLowerCase() ?? '';
    if (base === 'image/jpg') return 'image/jpeg';
    return base;
  }

  private extractExtension(originalname: string, mimetype: string): string {
    const fromName = path.extname(originalname).replace(/^\./, '').toLowerCase();
    if (fromName) return fromName === 'jpeg' ? 'jpg' : fromName;
    const normalizedMime = this.normalizeMimeType(mimetype);
    if (!normalizedMime.startsWith('image/')) return '';
    const fromMime = normalizedMime.split('/')[1]?.toLowerCase();
    return fromMime === 'jpeg' ? 'jpg' : (fromMime ?? '');
  }

  private detectFromBuffer(buffer: Buffer): ValidatedImageResult | null {
    if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
      return { ext: 'jpg', mime: 'image/jpeg' };
    }
    if (
      buffer.length >= 8 &&
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47 &&
      buffer[4] === 0x0d &&
      buffer[5] === 0x0a &&
      buffer[6] === 0x1a &&
      buffer[7] === 0x0a
    ) {
      return { ext: 'png', mime: 'image/png' };
    }
    if (
      buffer.length >= 12 &&
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    ) {
      return { ext: 'webp', mime: 'image/webp' };
    }
    return null;
  }

  isHeaderAllowed(originalname: string, mimetype: string): boolean {
    const normalizedMime = this.normalizeMimeType(mimetype);
    const ext = this.extractExtension(originalname, mimetype);
    const mimeOk =
      (MIME_TYPES_FOTO_PERMITIDOS as readonly string[]).includes(normalizedMime) ||
      normalizedMime === 'application/octet-stream' ||
      normalizedMime === '';
    const extOk = ext === '' || (EXTENSOES_FOTO_PERMITIDAS as readonly string[]).includes(ext);
    return mimeOk && extOk;
  }

  validateBuffer(file: {
    originalname: string;
    mimetype: string;
    size: number;
    buffer: Buffer;
  }): ValidatedImageResult {
    const detected = this.detectFromBuffer(file.buffer);
    if (detected) {
      return detected;
    }

    console.warn('[Upload Rejected]', {
      originalname: file.originalname,
      mimetype: file.mimetype,
      size: file.size,
      headHex: file.buffer.subarray(0, 12).toString('hex'),
    });
    throw new AppError(
      400,
      'FORMATO_NAO_AUTORIZADO',
      'Formato de arquivo não autorizado. Envie apenas imagens JPG, PNG ou WEBP.',
    );
  }
}

