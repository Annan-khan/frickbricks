import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/admin-auth';
import { getCacheControlHeader, invalidateCacheTags } from '@/lib/cache';
import { fetchBannersList } from '@/lib/data';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const fresh = searchParams.get('fresh') === '1';
    const banners = await fetchBannersList(fresh);

    return NextResponse.json(
      { success: true, data: banners },
      { headers: getCacheControlHeader(fresh, 60, 600) }
    );
  } catch (error: any) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const authError = await requireAdmin(request);
  if (authError) return authError;

  try {
    const body = await request.json();
    const { title, imageUrl, linkUrl, isActive, order } = body;

    if (!imageUrl) {
      return NextResponse.json({ success: false, message: 'Image URL is required' }, { status: 400 });
    }

    const banner = await prisma.banner.create({
      data: {
        title: title || '',
        imageUrl,
        linkUrl: linkUrl || '',
        isActive: isActive !== undefined ? Boolean(isActive) : true,
        order: order ? parseInt(order) : 0,
      },
    });

    invalidateCacheTags(['banners', 'home'], ['/']);

    return NextResponse.json({ success: true, data: banner });
  } catch (error: any) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const authError = await requireAdmin(request);
  if (authError) return authError;

  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ success: false, message: 'ID required' }, { status: 400 });
    }

    await prisma.banner.delete({
      where: { id },
    });

    invalidateCacheTags(['banners', 'home'], ['/']);

    return NextResponse.json({ success: true, message: 'Banner deleted' });
  } catch (error: any) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}
