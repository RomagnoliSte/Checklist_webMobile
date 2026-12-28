import crypto from 'node:crypto';

export interface TokenService {
  generate(): { token: string; hash: string };
  hash(token: string): string;
}

/**
 * Implementação criptográfica baseada em SHA-256 para tokens de acesso público.
 */
export class CryptoTokenService implements TokenService {
  generate(): { token: string; hash: string } {
    const token = crypto.randomBytes(24).toString('base64url');
    return {
      token,
      hash: this.hash(token),
    };
  }

  hash(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex');
  }
}

export function hashPublicAccessToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}
