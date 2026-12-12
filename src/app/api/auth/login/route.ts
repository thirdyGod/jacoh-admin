import { NextResponse } from 'next/server';
import {
  ADMIN_COOKIE,
  ADMIN_COOKIE_MAX_AGE,
  expectedSessionToken,
  isValidAccessCode,
} from '@/lib/remote/auth-cookie';

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { accessCode?: string };
    const provided = typeof body.accessCode === 'string' ? body.accessCode : '';
    const token = expectedSessionToken();

    if (!token) {
      return NextResponse.json({ valid: false }, { status: 500 });
    }

    if (!isValidAccessCode(provided)) {
      return NextResponse.json({ valid: false }, { status: 401 });
    }

    const res = NextResponse.json({ valid: true });
    res.cookies.set(ADMIN_COOKIE, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: ADMIN_COOKIE_MAX_AGE,
    });
    return res;
  } catch {
    return NextResponse.json({ valid: false }, { status: 400 });
  }
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(ADMIN_COOKIE, '', { path: '/', maxAge: 0 });
  return res;
}
