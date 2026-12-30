import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';

export function proxy(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;

  // Prevent search engines from indexing or framing admin routes
  if (pathname.startsWith('/admin')) {
    const response = NextResponse.next();
    response.headers.set('X-Robots-Tag', 'noindex, nofollow');
    response.headers.set('X-Frame-Options', 'DENY');
    response.headers.set('X-Content-Type-Options', 'nosniff');
    response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
    response.headers.set('Cache-Control', 'no-store');
    return response;
  }

  // Never rate-limit load balancer health checks
  if (pathname === '/api/health') {
    return NextResponse.next();
  }

  const ip = getClientIp(request.headers);
  const method = request.method.toUpperCase();

  let bucketKey = `api:${ip}`;
  let limit = 180;
  let windowMs = 60_000;

  if (
    method === 'POST' &&
    (pathname === '/api/admin/login' || pathname === '/api/admin/password')
  ) {
    // Strict brute-force protection on admin auth: 10 attempts per 15 minutes per IP
    bucketKey = `admin-auth:${pathname}:${ip}`;
    limit = 10;
    windowMs = 15 * 60_000;
  } else if (
    method === 'POST' &&
    (pathname === '/api/orders' || pathname === '/api/orders/lookup' || pathname === '/api/upload')
  ) {
    bucketKey = `write:${pathname}:${ip}`;
    limit = 20;
  } else if (pathname === '/api/products' && searchParams.has('search')) {
    bucketKey = `search:${ip}`;
    limit = 45;
  }

  const result = checkRateLimit(bucketKey, limit, windowMs);

  if (!result.allowed) {
    return NextResponse.json(
      {
        success: false,
        message: 'Too many requests. Please slow down and try again shortly.',
      },
      {
        status: 429,
        headers: {
          'Retry-After': String(result.retryAfterSeconds),
          'X-RateLimit-Limit': String(result.limit),
          'X-RateLimit-Remaining': '0',
        },
      }
    );
  }

  const response = NextResponse.next();
  response.headers.set('X-RateLimit-Limit', String(result.limit));
  response.headers.set('X-RateLimit-Remaining', String(result.remaining));
  response.headers.set('X-Content-Type-Options', 'nosniff');
  return response;
}

export const config = {
  matcher: ['/api/:path*', '/admin/:path*'],
};
