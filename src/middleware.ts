import { NextRequest, NextResponse } from 'next/server';

const PROTECTED_DEV_PAGES = [
  '/setup-db',
  '/fix-database',
  '/test-invitation',
  '/admin',
  '/auth/fix-auth',
];

const PROTECTED_DEV_APIS = [
  '/api/admin',
  '/api/setup-db',
  '/api/update-schema',
];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const isDevApi = PROTECTED_DEV_APIS.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
  const isDevPage = PROTECTED_DEV_PAGES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );

  if (!isDevApi && !isDevPage) {
    return NextResponse.next();
  }

  // Allow in local development unless explicitly locked, or if ADMIN_SECRET matches
  const adminSecret = process.env.ADMIN_SECRET;
  const providedSecret = request.headers.get('x-admin-secret');
  const hasValidSecret = Boolean(adminSecret && providedSecret && adminSecret === providedSecret);

  if (process.env.NODE_ENV === 'production' && !hasValidSecret) {
    if (isDevApi) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    return new NextResponse('Not Found', { status: 404 });
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/setup-db/:path*',
    '/fix-database/:path*',
    '/test-invitation/:path*',
    '/admin/:path*',
    '/auth/fix-auth/:path*',
    '/api/admin/:path*',
    '/api/setup-db/:path*',
    '/api/update-schema/:path*',
  ],
};
