import crypto from 'crypto';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export const ADMIN_COOKIE_NAME = 'figbricks_admin_session';
const ADMIN_PASSWORD_SETTING_KEY = 'admin_password_hash';
const SESSION_TTL_SECONDS = 60 * 60 * 2; // 2 hours max per active session

function getEnvAdminPassword(): string | null {
  const pw = process.env.ADMIN_PASSWORD?.trim();
  return pw && pw.length > 0 ? pw : null;
}

function getSessionSecret(fallbackKeySource?: string | null): string | null {
  const explicit = process.env.ADMIN_SESSION_SECRET?.trim();
  if (explicit && explicit.length >= 32) {
    return explicit;
  }
  // Require an explicit, high-entropy ADMIN_SESSION_SECRET in production
  if (process.env.NODE_ENV === 'production') {
    if (explicit && explicit.length >= 16) {
      console.warn('ADMIN_SESSION_SECRET should be at least 32 characters in production.');
      return explicit;
    }
    console.error('ADMIN_SESSION_SECRET is missing or too short in production.');
    return null;
  }
  const source = fallbackKeySource || getEnvAdminPassword();
  if (!source) return null;
  return crypto
    .createHmac('sha256', 'figbricks-admin-session-key-v1')
    .update(source)
    .digest('hex');
}

function sha256(value: string): Buffer {
  return crypto.createHash('sha256').update(value, 'utf8').digest();
}

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

function hashScryptPassword(plain: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(plain, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

function verifyScryptPassword(candidate: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  try {
    const derived = crypto.scryptSync(candidate, salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

type ActivePasswordRecord =
  | { source: 'db'; hash: string; fingerprint: string }
  | { source: 'env'; plain: string; fingerprint: string };

async function getActivePasswordRecord(): Promise<ActivePasswordRecord | null> {
  let dbSetting: { value: string } | null = null;
  let dbReadSucceeded = false;

  try {
    dbSetting = await prisma.adminSetting.findUnique({
      where: { key: ADMIN_PASSWORD_SETTING_KEY },
      select: { value: true },
    });
    dbReadSucceeded = true;
  } catch (err) {
    console.error('Failed to read admin password setting:', err);
  }

  if (dbSetting?.value) {
    return {
      source: 'db',
      hash: dbSetting.value,
      fingerprint: sha256Hex(dbSetting.value).slice(0, 16),
    };
  }

  // Fail closed if the database cannot be checked so a DB error can never bypass a rotated password
  if (!dbReadSucceeded) {
    return null;
  }

  const envPw = getEnvAdminPassword();
  if (!envPw) return null;

  return {
    source: 'env',
    plain: envPw,
    fingerprint: sha256Hex(envPw).slice(0, 16),
  };
}

export async function isAdminConfigured(): Promise<boolean> {
  return (await getActivePasswordRecord()) !== null;
}

export async function verifyAdminPassword(candidate: string): Promise<boolean> {
  if (!candidate) return false;
  const record = await getActivePasswordRecord();
  if (!record) return false;

  if (record.source === 'db') {
    return verifyScryptPassword(candidate, record.hash);
  }

  return crypto.timingSafeEqual(sha256(candidate), sha256(record.plain));
}

export async function createAdminSessionToken(
  ttlSeconds = SESSION_TTL_SECONDS,
  overrideSecretSource?: string,
  overrideFingerprint?: string
): Promise<string | null> {
  let fingerprint = overrideFingerprint;
  let secretSource = overrideSecretSource;

  if (!fingerprint) {
    const record = await getActivePasswordRecord();
    if (!record) return null;
    fingerprint = record.fingerprint;
    secretSource = record.source === 'db' ? record.hash : record.plain;
  }

  const secret = getSessionSecret(secretSource);
  if (!secret) return null;

  const expiresAt = Date.now() + ttlSeconds * 1000;
  const nonce = crypto.randomBytes(12).toString('hex');
  const payload = `${expiresAt}.${nonce}.${fingerprint}`;
  const signature = crypto
    .createHmac('sha256', secret)
    .update(`admin:${payload}`)
    .digest('hex');

  return `${payload}.${signature}`;
}

export async function setAdminPassword(newPassword: string): Promise<string | null> {
  const newHash = hashScryptPassword(newPassword);
  await prisma.adminSetting.upsert({
    where: { key: ADMIN_PASSWORD_SETTING_KEY },
    create: { key: ADMIN_PASSWORD_SETTING_KEY, value: newHash },
    update: { value: newHash },
  });

  const newFingerprint = sha256Hex(newHash).slice(0, 16);
  return createAdminSessionToken(SESSION_TTL_SECONDS, newHash, newFingerprint);
}

export async function verifyAdminSessionToken(
  token: string | undefined | null
): Promise<boolean> {
  if (!token) return false;

  const parts = token.split('.');
  if (parts.length !== 4) return false;

  const [expiresStr, nonce, tokenFingerprint, signature] = parts;
  if (
    !expiresStr ||
    !nonce ||
    !/^[a-f0-9]{24}$/.test(nonce) ||
    !tokenFingerprint ||
    !signature ||
    !/^\d+$/.test(expiresStr)
  ) {
    return false;
  }

  const expiresAt = Number(expiresStr);
  if (!Number.isFinite(expiresAt) || expiresAt <= Date.now()) {
    return false;
  }

  const record = await getActivePasswordRecord();
  if (!record) return false;

  // Reject tokens issued before the latest password change
  const fpBuf = Buffer.from(tokenFingerprint, 'utf8');
  const expectedFpBuf = Buffer.from(record.fingerprint, 'utf8');
  if (fpBuf.length !== expectedFpBuf.length || !crypto.timingSafeEqual(fpBuf, expectedFpBuf)) {
    return false;
  }

  const secret = getSessionSecret(record.source === 'db' ? record.hash : record.plain);
  if (!secret) return false;

  const expectedSig = crypto
    .createHmac('sha256', secret)
    .update(`admin:${expiresStr}.${nonce}.${tokenFingerprint}`)
    .digest('hex');

  const sigBuf = Buffer.from(signature, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length) return false;

  return crypto.timingSafeEqual(sigBuf, expectedBuf);
}

export function isSameOriginRequest(request: Request): boolean {
  const method = request.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    return true;
  }

  const origin = request.headers.get('origin');
  const host = request.headers.get('x-forwarded-host') || request.headers.get('host');

  if (!origin) {
    // Allow non-browser / server-side calls only if Sec-Fetch-Site is not cross-site
    const fetchSite = request.headers.get('sec-fetch-site');
    return fetchSite !== 'cross-site';
  }

  if (!host) return false;
  try {
    const originHost = new URL(origin).host.toLowerCase();
    return originHost === host.split(',')[0].trim().toLowerCase();
  } catch {
    return false;
  }
}

export async function isAdminAuthenticated(): Promise<boolean> {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
  return verifyAdminSessionToken(token);
}

export async function requireAdmin(request?: Request): Promise<NextResponse | null> {
  if (request && !isSameOriginRequest(request)) {
    return NextResponse.json(
      { success: false, message: 'Forbidden: Cross-origin admin request rejected' },
      { status: 403, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const authed = await isAdminAuthenticated();
  if (!authed) {
    return NextResponse.json(
      { success: false, message: 'Unauthorized: Admin authentication required' },
      { status: 401, headers: { 'Cache-Control': 'no-store' } }
    );
  }
  return null;
}

export const ADMIN_SESSION_COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: 'strict' as const,
  secure: process.env.NODE_ENV === 'production',
  path: '/',
  maxAge: SESSION_TTL_SECONDS,
};
