import { createHmac, randomBytes, timingSafeEqual } from 'crypto';

// Server-only helpers for signed stateless admin sessions and brute-force lockout.
// Signing key derives from ADMIN_ACCESS_CODE (plus optional SESSION_SECRET), so
// rotating the access code automatically invalidates every active session.

export const ADMIN_COOKIE = 'jacoh_admin_session';
export const ADMIN_COOKIE_MAX_AGE = 60 * 60 * 12; // 12 hours

export const LOGIN_GUARD_COOKIE = 'jacoh_login_guard';
export const MAX_LOGIN_ATTEMPTS = 5;
export const LOCKOUT_MS = 15 * 60 * 1000; // 15 minutes

function getSigningSecret(): string | null {
  const accessCode = process.env.ADMIN_ACCESS_CODE;
  if (!accessCode) return null;
  const extra = process.env.SESSION_SECRET ?? '';
  return extra ? `${extra}:${accessCode}` : accessCode;
}

function signPayload(payload: string, purpose: string): string | null {
  const secret = getSigningSecret();
  if (!secret) return null;
  return createHmac('sha256', secret).update(`${purpose}:${payload}`).digest('base64url');
}

function safeEqualString(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  return bufA.length === bufB.length && timingSafeEqual(bufA, bufB);
}

/**
 * Creates a fresh signed stateless session token: `${iat}.${exp}.${nonce}.${sig}`
 * (timestamps in milliseconds).
 */
export function createSessionToken(): string | null {
  const iat = Date.now();
  const exp = iat + ADMIN_COOKIE_MAX_AGE * 1000;
  const nonce = randomBytes(16).toString('base64url');
  const payload = `${iat}.${exp}.${nonce}`;
  const sig = signPayload(payload, 'jacoh-admin-session-v2');
  if (!sig) return null;
  return `${payload}.${sig}`;
}

export function isValidSessionToken(token: string | undefined): boolean {
  if (!token) return false;
  const parts = token.split('.');
  if (parts.length !== 4) return false;

  const [iatStr, expStr, nonce, sig] = parts;
  if (!iatStr || !expStr || !nonce || !sig) return false;

  const iat = Number(iatStr);
  const exp = Number(expStr);
  if (!Number.isFinite(iat) || !Number.isFinite(exp)) return false;

  const now = Date.now();
  if (now >= exp || iat > now + 60_000) return false;

  const payload = `${iatStr}.${expStr}.${nonce}`;
  const expectedSig = signPayload(payload, 'jacoh-admin-session-v2');
  if (!expectedSig) return false;

  return safeEqualString(sig, expectedSig);
}

export function isValidAccessCode(provided: string): boolean {
  const expected = process.env.ADMIN_ACCESS_CODE;
  if (!expected || !provided) return false;
  return safeEqualString(provided, expected);
}

export interface LoginGuardState {
  attempts: number;
  lockedUntil: number;
}

export function parseLoginGuard(cookieVal: string | undefined): LoginGuardState {
  const empty: LoginGuardState = { attempts: 0, lockedUntil: 0 };
  if (!cookieVal) return empty;

  const parts = cookieVal.split('.');
  if (parts.length !== 3) return empty;

  const [attemptsStr, lockedUntilStr, sig] = parts;
  if (!attemptsStr || !lockedUntilStr || !sig) return empty;

  const payload = `${attemptsStr}.${lockedUntilStr}`;
  const expectedSig = signPayload(payload, 'jacoh-login-guard-v1');
  if (!expectedSig || !safeEqualString(sig, expectedSig)) return empty;

  const attempts = Number(attemptsStr);
  const lockedUntil = Number(lockedUntilStr);
  if (!Number.isFinite(attempts) || !Number.isFinite(lockedUntil)) return empty;

  // If a lockout was active and has now expired, reset the guard cleanly.
  if (lockedUntil > 0 && Date.now() >= lockedUntil) {
    return empty;
  }

  return { attempts: Math.max(0, Math.floor(attempts)), lockedUntil: Math.max(0, lockedUntil) };
}

export function createLoginGuardCookie(attempts: number, lockedUntil: number): string | null {
  const safeAttempts = Math.max(0, Math.floor(attempts));
  const safeLockedUntil = Math.max(0, Math.floor(lockedUntil));
  const payload = `${safeAttempts}.${safeLockedUntil}`;
  const sig = signPayload(payload, 'jacoh-login-guard-v1');
  if (!sig) return null;
  return `${payload}.${sig}`;
}
