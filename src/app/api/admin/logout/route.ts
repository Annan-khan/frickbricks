import { NextResponse } from 'next/server';
import {
  ADMIN_COOKIE_NAME,
  ADMIN_SESSION_COOKIE_OPTIONS,
  isSameOriginRequest,
} from '@/lib/admin-auth';

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json(
      { success: false, message: 'Forbidden' },
      { status: 403, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const response = NextResponse.json(
    { success: true },
    { headers: { 'Cache-Control': 'no-store' } }
  );

  response.cookies.set(ADMIN_COOKIE_NAME, '', {
    ...ADMIN_SESSION_COOKIE_OPTIONS,
    maxAge: 0,
  });

  return response;
}
