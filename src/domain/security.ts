import crypto from 'node:crypto';
import { argon2idAsync } from '@noble/hashes/argon2.js';

const ARGON2_OPTS = {
  t: 2,
  m: 16384, // 16 MiB
  p: 1,
  dkLen: 32,
};

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function generateUuid(): string {
  return crypto.randomUUID();
}

/**
 * Generates an independent random access_id with >= 128 bits of CSPRNG entropy.
 * 18 random bytes = 144 bits of entropy, encoded as URL-safe base64url (24 chars)
 * prefixed with "SND-" (28 chars total, non-sequential, practically unguessable).
 */
export function generateAccessId(): string {
  const bytes = crypto.randomBytes(18); // 144 bits >= 128 bits
  const token = bytes.toString('base64url');
  return `SND-${token}`;
}

/**
 * Generates a high-entropy one-time secret code for client login (160 bits entropy).
 */
export function generateClientSecretCode(): string {
  const charset = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  const bytes = crypto.randomBytes(20);
  const chars: string[] = [];
  for (let i = 0; i < 20; i++) {
    chars.push(charset[bytes[i] % charset.length]);
  }
  return `${chars.slice(0, 5).join('')}-${chars.slice(5, 10).join('')}-${chars.slice(10, 15).join('')}-${chars.slice(15, 20).join('')}`;
}

export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString('base64url');
}

export function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token, 'utf8').digest('hex');
}

export function computeSha256Hex(data: Buffer | Uint8Array): string {
  return crypto.createHash('sha256').update(data).digest('hex');
}

export async function hashSecretArgon2id(secret: string): Promise<string> {
  if (!secret || secret.length < 4) {
    throw new Error('SECRET_TOO_SHORT');
  }
  const salt = crypto.randomBytes(16);
  const derived = await argon2idAsync(Buffer.from(secret, 'utf8'), salt, ARGON2_OPTS);
  const saltB64 = salt.toString('base64url');
  const hashB64 = Buffer.from(derived).toString('base64url');
  return `$argon2id$v=19$m=${ARGON2_OPTS.m},t=${ARGON2_OPTS.t},p=${ARGON2_OPTS.p}$${saltB64}$${hashB64}`;
}

export async function verifySecretArgon2id(secret: string, storedPhc: string): Promise<boolean> {
  if (!secret || !storedPhc) return false;
  const parts = storedPhc.split('$');
  // Expected: ['', 'argon2id', 'v=19', 'm=...,t=...,p=...', saltB64, hashB64]
  if (parts.length !== 6 || parts[1] !== 'argon2id') {
    return false;
  }
  const paramMap = new Map<string, number>();
  for (const kv of parts[3].split(',')) {
    const [k, v] = kv.split('=');
    const num = Number(v);
    if (k && Number.isFinite(num)) paramMap.set(k, num);
  }
  const m = paramMap.get('m') ?? ARGON2_OPTS.m;
  const t = paramMap.get('t') ?? ARGON2_OPTS.t;
  const p = paramMap.get('p') ?? ARGON2_OPTS.p;
  const salt = Buffer.from(parts[4], 'base64url');
  const expectedHash = Buffer.from(parts[5], 'base64url');
  if (salt.length < 8 || expectedHash.length < 16) return false;

  const derived = await argon2idAsync(Buffer.from(secret, 'utf8'), salt, {
    m,
    t,
    p,
    dkLen: expectedHash.length,
  });
  const derivedBuf = Buffer.from(derived);
  if (derivedBuf.length !== expectedHash.length) return false;
  return crypto.timingSafeEqual(derivedBuf, expectedHash);
}

/**
 * RFC 6238 TOTP MFA Secret & Verification
 */
export function generateTotpSecret(): string {
  const bytes = crypto.randomBytes(20);
  let bits = 0;
  let value = 0;
  let output = '';
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

function decodeBase32(input: string): Buffer {
  const clean = input.toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const char of clean) {
    const idx = BASE32_ALPHABET.indexOf(char);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

export function generateTotpCode(secretBase32: string, timestampMs: number = Date.now()): string {
  const key = decodeBase32(secretBase32);
  const counter = Math.floor(timestampMs / 1000 / 30);
  const counterBuf = Buffer.alloc(8);
  counterBuf.writeBigUInt64BE(BigInt(counter));
  const hmac = crypto.createHmac('sha1', key).update(counterBuf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binary =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  return String(binary % 1_000_000).padStart(6, '0');
}

export function verifyTotpCode(
  secretBase32: string,
  code: string,
  timestampMs: number = Date.now()
): boolean {
  const cleanCode = code.trim();
  if (!/^\d{6}$/.test(cleanCode)) return false;
  for (const stepOffset of [-1, 0, 1]) {
    const candidate = generateTotpCode(secretBase32, timestampMs + stepOffset * 30_000);
    if (crypto.timingSafeEqual(Buffer.from(candidate), Buffer.from(cleanCode))) {
      return true;
    }
  }
  return false;
}

/**
 * Signed temporary download tokens for private files (short TTL, bound to fileId & actor)
 */
export interface DownloadTokenPayload {
  fileId: string;
  actorType: 'client' | 'admin';
  actorId: string;
  exp: number;
}

export function createSignedDownloadToken(
  payload: Omit<DownloadTokenPayload, 'exp'>,
  signingSecret: string,
  ttlSeconds: number = 60
): string {
  const full: DownloadTokenPayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const encoded = Buffer.from(JSON.stringify(full), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', signingSecret).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySignedDownloadToken(
  token: string,
  signingSecret: string
): DownloadTokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', signingSecret).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const decoded = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as DownloadTokenPayload;
    if (!decoded.fileId || !decoded.actorId || !decoded.actorType) return null;
    if (decoded.exp < Math.floor(Date.now() / 1000)) return null;
    return decoded;
  } catch {
    return null;
  }
}

/**
 * In-memory Sliding Window Rate Limiter & Brute Force Guard
 */
export class RateLimiter {
  private buckets = new Map<string, { count: number; resetAt: number }>();

  checkAndConsume(key: string, maxRequests: number, windowMs: number, nowMs: number = Date.now()): {
    allowed: boolean;
    remaining: number;
    retryAfterSeconds: number;
  } {
    const existing = this.buckets.get(key);
    if (!existing || existing.resetAt <= nowMs) {
      this.buckets.set(key, { count: 1, resetAt: nowMs + windowMs });
      return { allowed: true, remaining: Math.max(0, maxRequests - 1), retryAfterSeconds: 0 };
    }
    if (existing.count >= maxRequests) {
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - nowMs) / 1000)),
      };
    }
    existing.count += 1;
    return {
      allowed: true,
      remaining: Math.max(0, maxRequests - existing.count),
      retryAfterSeconds: 0,
    };
  }

  reset(key: string): void {
    this.buckets.delete(key);
  }
}

const SENSITIVE_KEY_PATTERN = /(password|secret|token|hash|mfa|credential|private_key)/i;

export function sanitizeAuditMetadata(
  input: Record<string, unknown>
): Record<string, string | number | boolean | null> {
  const safe: Record<string, string | number | boolean | null> = {};
  for (const [k, v] of Object.entries(input)) {
    if (SENSITIVE_KEY_PATTERN.test(k)) {
      continue;
    }
    if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean' || v === null) {
      safe[k] = v;
    } else if (v !== undefined) {
      safe[k] = JSON.stringify(v);
    }
  }
  return safe;
}
