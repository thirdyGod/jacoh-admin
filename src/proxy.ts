import { NextResponse, type NextRequest } from 'next/server';
import { ADMIN_COOKIE, isValidSessionToken } from '@/lib/remote/auth-cookie';

const PROTECTED_PREFIXES = [
  '/dashboard',
  '/organizations',
  '/products',
  '/inventory',
  '/transactions',
  '/customers',
  '/users',
  '/reports',
  '/activity-logs',
  '/settings',
];

function isProtectedPath(pathname: string): boolean {
  return PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const sessionToken = request.cookies.get(ADMIN_COOKIE)?.value;
  const isAuthenticated = isValidSessionToken(sessionToken);

  if (pathname === '/') {
    const dest = isAuthenticated ? '/dashboard' : '/login';
    return NextResponse.redirect(new URL(dest, request.url));
  }

  if (pathname === '/login') {
    if (isAuthenticated) {
      return NextResponse.redirect(new URL('/dashboard', request.url));
    }
    return NextResponse.next();
  }

  if (isProtectedPath(pathname) && !isAuthenticated) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('reason', 'expired');
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/((?!api|_next/static|_next/image|favicon.ico|logos|fonts|.*\\.(?:png|jpg|jpeg|svg|gif|webp|ico|ttf|woff|woff2|css|js|map)$).*)',
  ],
};
