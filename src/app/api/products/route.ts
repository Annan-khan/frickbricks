import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/admin-auth';
import { getCacheControlHeader, invalidateCacheTags } from '@/lib/cache';
import { fetchProductsList } from '@/lib/data';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const categorySlug = searchParams.get('category');
    const search = searchParams.get('search');
    const featured = searchParams.get('featured') === 'true';
    const fresh = searchParams.get('fresh') === '1';

    const products = await fetchProductsList({
      categorySlug,
      search,
      featured,
      fresh,
    });

    return NextResponse.json(
      { success: true, data: products },
      { headers: getCacheControlHeader(fresh, 30, 300) }
    );
  } catch (error: any) {
    console.error('Fetch products error:', error);
    return NextResponse.json(
      { success: false, message: error.message || 'Failed to fetch products' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const authError = await requireAdmin();
  if (authError) return authError;

  try {
    const body = await request.json();
    const { name, description, price, oldPrice, stock, images, categoryId, isFeatured } = body;

    if (!name || price === undefined || !categoryId) {
      return NextResponse.json(
        { success: false, message: 'Name, price, and category are required' },
        { status: 400 }
      );
    }

    const slug = `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '')}-${Date.now().toString().slice(-4)}`;

    const product = await prisma.product.create({
      data: {
        name,
        slug,
        description: description || '',
        price: parseFloat(price),
        oldPrice: oldPrice ? parseFloat(oldPrice) : null,
        stock: parseInt(stock) || 0,
        images: Array.isArray(images) ? images : [],
        categoryId,
        isFeatured: Boolean(isFeatured),
      },
      include: { category: true },
    });

    invalidateCacheTags(['products', 'categories', 'home'], ['/', '/products']);

    return NextResponse.json({ success: true, data: product });
  } catch (error: any) {
    console.error('Create product error:', error);
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  const authError = await requireAdmin();
  if (authError) return authError;

  try {
    const body = await request.json();
    const { id, name, description, price, oldPrice, stock, images, categoryId, isFeatured } = body;

    if (!id) {
      return NextResponse.json({ success: false, message: 'Product ID required' }, { status: 400 });
    }

    const updated = await prisma.product.update({
      where: { id },
      data: {
        ...(name && { name }),
        ...(description !== undefined && { description }),
        ...(price !== undefined && { price: parseFloat(price) }),
        ...(oldPrice !== undefined && { oldPrice: oldPrice ? parseFloat(oldPrice) : null }),
        ...(stock !== undefined && { stock: parseInt(stock) }),
        ...(images !== undefined && { images }),
        ...(categoryId && { categoryId }),
        ...(isFeatured !== undefined && { isFeatured }),
      },
      include: { category: true },
    });

    invalidateCacheTags(
      ['products', 'categories', 'home', `product:${updated.slug}`],
      ['/', '/products', `/products/${updated.slug}`]
    );

    return NextResponse.json({ success: true, data: updated });
  } catch (error: any) {
    console.error('Update product error:', error);
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const authError = await requireAdmin();
  if (authError) return authError;

  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ success: false, message: 'ID required' }, { status: 400 });
    }

    let deletedSlug = '';
    await prisma.$transaction(async (tx) => {
      const existing = await tx.product.findUnique({
        where: { id },
        select: { slug: true },
      });
      if (existing) deletedSlug = existing.slug;

      // Delete any associated order items first to satisfy foreign key constraints
      await tx.orderItem.deleteMany({
        where: { productId: id },
      });

      // Delete the product
      await tx.product.delete({
        where: { id },
      });
    });

    invalidateCacheTags(
      ['products', 'categories', 'home', ...(deletedSlug ? [`product:${deletedSlug}`] : [])],
      ['/', '/products']
    );

    return NextResponse.json({ success: true, message: 'Product deleted successfully' });
  } catch (error: any) {
    console.error('Delete product error:', error);
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}
