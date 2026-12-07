import { NextResponse } from 'next/server';
import {
  ADMIN_COOKIE_NAME,
  ADMIN_SESSION_COOKIE_OPTIONS,
  createAdminSessionToken,
  isAdminConfigured,
  verifyAdminPassword,
} from '@/lib/admin-auth';

export async function POST(request: Request) {
  try {
    if (!(await isAdminConfigured())) {
      return NextResponse.json(
        {
          success: false,
          message: 'Admin login is not configured. Set ADMIN_PASSWORD in .env.',
        },
        { status: 503 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const password = typeof body?.password === 'string' ? body.password : '';

    if (!(await verifyAdminPassword(password))) {
      return NextResponse.json(
        { success: false, message: 'Invalid password' },
        { status: 401 }
      );
    }

    const token = await createAdminSessionToken();
    if (!token) {
      return NextResponse.json(
        { success: false, message: 'Failed to create admin session' },
        { status: 500 }
      );
    }

    const response = NextResponse.json(
      { success: true },
      { headers: { 'Cache-Control': 'no-store' } }
    );

    response.cookies.set(ADMIN_COOKIE_NAME, token, ADMIN_SESSION_COOKIE_OPTIONS);

    return response;
  } catch (error) {
    console.error('Admin login error:', error);
    return NextResponse.json(
      { success: false, message: 'Login failed' },
      { status: 500 }
    );
  }
}
