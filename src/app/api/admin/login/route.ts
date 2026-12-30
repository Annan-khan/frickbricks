import { NextResponse } from 'next/server';
import {
  ADMIN_COOKIE_NAME,
  ADMIN_SESSION_COOKIE_OPTIONS,
  createAdminSessionToken,
  isAdminConfigured,
  isSameOriginRequest,
  verifyAdminPassword,
} from '@/lib/admin-auth';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' };

export async function POST(request: Request) {
  try {
    if (!isSameOriginRequest(request)) {
      return NextResponse.json(
        { success: false, message: 'Forbidden: Cross-origin login rejected' },
        { status: 403, headers: NO_STORE_HEADERS }
      );
    }

    const ip = getClientIp(request.headers);
    const ipLimit = checkRateLimit(`login-ip:${ip}`, 10, 15 * 60_000);
    const globalLimit = checkRateLimit('login-global', 30, 15 * 60_000);
    if (!ipLimit.allowed || !globalLimit.allowed) {
      const retryAfter = Math.max(ipLimit.retryAfterSeconds, globalLimit.retryAfterSeconds, 1);
      return NextResponse.json(
        { success: false, message: 'Too many login attempts. Please try again later.' },
        {
          status: 429,
          headers: { ...NO_STORE_HEADERS, 'Retry-After': String(retryAfter) },
        }
      );
    }

    if (!(await isAdminConfigured())) {
      return NextResponse.json(
        {
          success: false,
          message: 'Admin login is not configured. Set ADMIN_PASSWORD in .env.',
        },
        { status: 503, headers: NO_STORE_HEADERS }
      );
    }

    const body = await request.json().catch(() => ({}));
    const password = typeof body?.password === 'string' ? body.password : '';

    if (!password || password.length > 256) {
      return NextResponse.json(
        { success: false, message: 'Invalid password' },
        { status: 401, headers: NO_STORE_HEADERS }
      );
    }

    if (!(await verifyAdminPassword(password))) {
      return NextResponse.json(
        { success: false, message: 'Invalid password' },
        { status: 401, headers: NO_STORE_HEADERS }
      );
    }

    const token = await createAdminSessionToken();
    if (!token) {
      return NextResponse.json(
        { success: false, message: 'Failed to create admin session' },
        { status: 500, headers: NO_STORE_HEADERS }
      );
    }

    const response = NextResponse.json(
      { success: true },
      { headers: NO_STORE_HEADERS }
    );

    response.cookies.set(ADMIN_COOKIE_NAME, token, ADMIN_SESSION_COOKIE_OPTIONS);

    return response;
  } catch (error) {
    console.error('Admin login error:', error);
    return NextResponse.json(
      { success: false, message: 'Login failed' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
