import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { env } from '../config/env.js';

export interface StoredFileResult {
  chave: string;
  extensao: string;
  url: string;
}

export interface StorageService {
  save(params: {
    codCicom: number;
    codChecklist: number;
    buffer: Buffer;
    extensao: string;
    contentType?: string;
  }): Promise<StoredFileResult>;
  delete(chave: string): Promise<void>;
  resolvePublicUrl(chave: string): string;
}

/**
 * Implementação local para desenvolvimento; grava apenas a chave e metadados no banco.
 */
export class LocalStorageService implements StorageService {
  constructor(private readonly baseDir: string = env.localUploadDir) {}

  async save(params: {
    codCicom: number;
    codChecklist: number;
    buffer: Buffer;
    extensao: string;
  }): Promise<StoredFileResult> {
    const ext = params.extensao.replace(/^\./, '').toLowerCase() || 'jpg';
    const fileId = crypto.randomUUID();
    const chave = `empresa-${params.codCicom}/checklist-${params.codChecklist}/${fileId}.${ext}`;
    const fullPath = path.join(this.baseDir, chave);

    await fs.mkdir(path.dirname(fullPath), { recursive: true });
    await fs.writeFile(fullPath, params.buffer);

    return {
      chave,
      extensao: ext,
      url: this.resolvePublicUrl(chave),
    };
  }

  async delete(chave: string): Promise<void> {
    if (chave.startsWith('seed/')) {
      return;
    }
    const normalized = path.normalize(chave).replace(/^(\.\.(\/|\\|$))+/, '');
    const fullPath = path.join(this.baseDir, normalized);
    try {
      await fs.unlink(fullPath);
    } catch (err) {
      const code = (err as NodeJS.ErrnoException).code;
      if (code !== 'ENOENT') {
        throw err;
      }
    }
  }

  resolvePublicUrl(chave: string): string {
    return `/uploads/${chave.replace(/\\/g, '/')}`;
  }
}

export interface S3StorageConfig {
  endpoint: string;
  bucket?: string;
  publicBaseUrl?: string;
  bearerToken?: string;
}

/**
 * Adapter S3/MinIO compatível via HTTP/endpoint configurável.
 * Valida o endpoint no construtor para garantir conformidade com LSP.
 */
export class S3CompatibleStorageService implements StorageService {
  private readonly endpoint: string;
  private readonly bucket: string;
  private readonly publicBaseUrl: string;
  private readonly bearerToken: string;

  constructor(config: S3StorageConfig) {
    const normalizedEndpoint = config.endpoint.trim().replace(/\/+$/, '');
    if (!normalizedEndpoint) {
      throw new Error(
        'STORAGE_DRIVER=s3 exige S3_ENDPOINT configurado (ex.: MinIO, S3 Presigned Proxy ou R2).',
      );
    }
    this.endpoint = normalizedEndpoint;
    this.bucket = config.bucket ?? 'checklist-veicular';
    this.publicBaseUrl = (config.publicBaseUrl ?? '').replace(/\/+$/, '');
    this.bearerToken = config.bearerToken ?? '';
  }

  async save(params: {
    codCicom: number;
    codChecklist: number;
    buffer: Buffer;
    extensao: string;
    contentType?: string;
  }): Promise<StoredFileResult> {
    const ext = params.extensao.replace(/^\./, '').toLowerCase() || 'jpg';
    const fileId = crypto.randomUUID();
    const chave = `empresa-${params.codCicom}/checklist-${params.codChecklist}/${fileId}.${ext}`;

    const headers: Record<string, string> = {
      'Content-Type': params.contentType ?? 'image/jpeg',
    };
    if (this.bearerToken) {
      headers.Authorization = `Bearer ${this.bearerToken}`;
    }

    const res = await fetch(`${this.endpoint}/${this.bucket}/${chave}`, {
      method: 'PUT',
      headers,
      body: new Uint8Array(params.buffer),
    });

    if (!res.ok) {
      throw new Error(`Falha ao gravar foto no storage S3 (HTTP ${res.status}).`);
    }

    return {
      chave,
      extensao: ext,
      url: this.resolvePublicUrl(chave),
    };
  }

  async delete(chave: string): Promise<void> {
    if (chave.startsWith('seed/')) return;
    const headers: Record<string, string> = {};
    if (this.bearerToken) {
      headers.Authorization = `Bearer ${this.bearerToken}`;
    }
    await fetch(`${this.endpoint}/${this.bucket}/${chave}`, {
      method: 'DELETE',
      headers,
    }).catch(() => {});
  }

  resolvePublicUrl(chave: string): string {
    if (this.publicBaseUrl) {
      return `${this.publicBaseUrl}/${chave.replace(/\\/g, '/')}`;
    }
    return `${this.endpoint}/${this.bucket}/${chave.replace(/\\/g, '/')}`;
  }
}
