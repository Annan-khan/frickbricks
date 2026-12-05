import { NextResponse } from 'next/server';
import { getCacheControlHeader } from '@/lib/cache';
import { fetchProductBySlug } from '@/lib/data';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params;
    const { searchParams } = new URL(request.url);
    const fresh = searchParams.get('fresh') === '1';

    const product = await fetchProductBySlug(slug, fresh);

    if (!product) {
      return NextResponse.json(
        { success: false, message: 'Product not found' },
        { status: 404, headers: { 'Cache-Control': 'public, s-maxage=10' } }
      );
    }

    return NextResponse.json(
      { success: true, data: product },
      { headers: getCacheControlHeader(fresh, 30, 300) }
    );
  } catch (error: any) {
    console.error('Fetch product detail error:', error);
    return NextResponse.json(
      { success: false, message: error.message || 'Failed to fetch product' },
      { status: 500 }
    );
  }
}
