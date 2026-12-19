import { NextResponse, type NextRequest } from 'next/server';
import {
  ADMIN_COOKIE,
  ADMIN_COOKIE_MAX_AGE,
  LOGIN_GUARD_COOKIE,
  LOCKOUT_MS,
  MAX_LOGIN_ATTEMPTS,
  createLoginGuardCookie,
  createSessionToken,
  isValidAccessCode,
  isValidSessionToken,
  parseLoginGuard,
} from '@/lib/remote/auth-cookie';
import { isTotpEnabled, verifyTotpCode } from '@/lib/remote/totp';

const FAILURE_DELAY_MS = 800;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getCookieFlags() {
  return {
    httpOnly: true,
    sameSite: 'strict' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
  };
}

export async function GET(request: NextRequest) {
  const authenticated = isValidSessionToken(request.cookies.get(ADMIN_COOKIE)?.value);
  const guard = parseLoginGuard(request.cookies.get(LOGIN_GUARD_COOKIE)?.value);
  const lockedUntil = guard.lockedUntil > Date.now() ? guard.lockedUntil : 0;
  const remainingAttempts = lockedUntil ? 0 : Math.max(0, MAX_LOGIN_ATTEMPTS - guard.attempts);

  return NextResponse.json(
    {
      authenticated,
      totpRequired: isTotpEnabled(),
      lockedUntil,
      remainingAttempts,
    },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}

export async function POST(request: NextRequest) {
  try {
    if (!process.env.ADMIN_ACCESS_CODE) {
      return NextResponse.json(
        { valid: false, error: 'Server authentication is not configured.' },
        { status: 500 }
      );
    }

    const guard = parseLoginGuard(request.cookies.get(LOGIN_GUARD_COOKIE)?.value);
    const now = Date.now();
    if (guard.lockedUntil > now) {
      const minutesLeft = Math.max(1, Math.ceil((guard.lockedUntil - now) / 60_000));
      return NextResponse.json(
        {
          valid: false,
          error: `Too many failed attempts. Try again in ${minutesLeft} minute${minutesLeft === 1 ? '' : 's'}.`,
          lockedUntil: guard.lockedUntil,
          remainingAttempts: 0,
        },
        { status: 429 }
      );
    }

    const body = (await request.json()) as { accessCode?: string; totpCode?: string };
    const providedCode = typeof body.accessCode === 'string' ? body.accessCode : '';
    const providedTotp = typeof body.totpCode === 'string' ? body.totpCode : '';
    const totpRequired = isTotpEnabled();

    const accessValid = isValidAccessCode(providedCode);
    const totpValid =
      !totpRequired || verifyTotpCode(process.env.ADMIN_TOTP_SECRET ?? '', providedTotp);

    if (!accessValid || !totpValid) {
      await sleep(FAILURE_DELAY_MS);
      const nextAttempts = guard.attempts + 1;
      const isNowLocked = nextAttempts >= MAX_LOGIN_ATTEMPTS;
      const nextLockedUntil = isNowLocked ? Date.now() + LOCKOUT_MS : 0;
      const remainingAttempts = isNowLocked ? 0 : Math.max(0, MAX_LOGIN_ATTEMPTS - nextAttempts);

      let message: string;
      if (isNowLocked) {
        message = 'Too many failed attempts. Sign-in is temporarily locked for 15 minutes.';
      } else if (!accessValid) {
        message = `Invalid access code. ${remainingAttempts} attempt(s) remaining.`;
      } else {
        message = `Invalid 6-digit authenticator code. ${remainingAttempts} attempt(s) remaining.`;
      }

      const res = NextResponse.json(
        {
          valid: false,
          error: message,
          lockedUntil: nextLockedUntil,
          remainingAttempts,
        },
        { status: isNowLocked ? 429 : 401 }
      );

      const guardToken = createLoginGuardCookie(nextAttempts, nextLockedUntil);
      if (guardToken) {
        res.cookies.set(LOGIN_GUARD_COOKIE, guardToken, {
          ...getCookieFlags(),
          maxAge: Math.ceil(LOCKOUT_MS / 1000),
        });
      }

      return res;
    }

    const token = createSessionToken();
    if (!token) {
      return NextResponse.json(
        { valid: false, error: 'Failed to create session.' },
        { status: 500 }
      );
    }

    const res = NextResponse.json({ valid: true });
    res.cookies.set(ADMIN_COOKIE, token, {
      ...getCookieFlags(),
      maxAge: ADMIN_COOKIE_MAX_AGE,
    });
    res.cookies.set(LOGIN_GUARD_COOKIE, '', {
      ...getCookieFlags(),
      maxAge: 0,
    });
    return res;
  } catch {
    return NextResponse.json({ valid: false, error: 'Invalid request.' }, { status: 400 });
  }
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(ADMIN_COOKIE, '', {
    ...getCookieFlags(),
    maxAge: 0,
  });
  return res;
}
