import { NextResponse } from 'next/server';
import {
  ADMIN_COOKIE_NAME,
  ADMIN_SESSION_COOKIE_OPTIONS,
  requireAdmin,
  setAdminPassword,
  verifyAdminPassword,
} from '@/lib/admin-auth';

export async function POST(request: Request) {
  const authError = await requireAdmin();
  if (authError) return authError;

  try {
    const body = await request.json().catch(() => ({}));
    const currentPassword =
      typeof body?.currentPassword === 'string' ? body.currentPassword : '';
    const newPassword =
      typeof body?.newPassword === 'string' ? body.newPassword.trim() : '';
    const confirmPassword =
      typeof body?.confirmPassword === 'string' ? body.confirmPassword.trim() : '';

    if (!currentPassword || !newPassword) {
      return NextResponse.json(
        { success: false, message: 'Current password and new password are required.' },
        { status: 400 }
      );
    }

    if (newPassword.length < 6 || newPassword.length > 128) {
      return NextResponse.json(
        { success: false, message: 'New password must be between 6 and 128 characters.' },
        { status: 400 }
      );
    }

    if (newPassword !== confirmPassword) {
      return NextResponse.json(
        { success: false, message: 'New password and confirmation do not match.' },
        { status: 400 }
      );
    }

    const isCurrentValid = await verifyAdminPassword(currentPassword);
    if (!isCurrentValid) {
      return NextResponse.json(
        { success: false, message: 'Current password is incorrect.' },
        { status: 401 }
      );
    }

    const freshToken = await setAdminPassword(newPassword);

    const response = NextResponse.json(
      { success: true, message: 'Admin password updated successfully.' },
      { headers: { 'Cache-Control': 'no-store' } }
    );

    if (freshToken) {
      response.cookies.set(ADMIN_COOKIE_NAME, freshToken, ADMIN_SESSION_COOKIE_OPTIONS);
    }

    return response;
  } catch (error) {
    console.error('Update admin password error:', error);
    return NextResponse.json(
      { success: false, message: 'Failed to update admin password.' },
      { status: 500 }
    );
  }
}
