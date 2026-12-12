import { createHmac, timingSafeEqual } from 'crypto';

// Server-only helpers for the admin session cookie.
// The cookie value is an HMAC derived from ADMIN_ACCESS_CODE, so changing the
// access code automatically invalidates every existing session.

export const ADMIN_COOKIE = 'jacoh_admin_session';
export const ADMIN_COOKIE_MAX_AGE = 60 * 60 * 12; // 12 hours

export function expectedSessionToken(): string | null {
  const code = process.env.ADMIN_ACCESS_CODE;
  if (!code) return null;
  return createHmac('sha256', code).update('jacoh-admin-session-v1').digest('hex');
}

export function isValidSessionToken(token: string | undefined): boolean {
  const expected = expectedSessionToken();
  if (!expected || !token) return false;
  const a = Buffer.from(token);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function isValidAccessCode(provided: string): boolean {
  const expected = process.env.ADMIN_ACCESS_CODE;
  if (!expected || !provided) return false;
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}
