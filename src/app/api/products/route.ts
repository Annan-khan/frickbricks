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
  const authError = await requireAdmin(request);
  if (authError) return authError;

  try {
    const body = await request.json();
    const {
      name,
      description,
      price,
      oldPrice,
      stock,
      images,
      categoryId,
      categoryIds,
      isFeatured,
      order,
    } = body;

    const normalizedCategoryIds = Array.from(
      new Set<string>(
        [
          ...(Array.isArray(categoryIds) ? categoryIds : []),
          ...(categoryId ? [categoryId] : []),
        ]
          .filter((id): id is string => typeof id === 'string')
          .map((id) => id.trim())
          .filter(Boolean)
      )
    );

    if (!name || price === undefined || normalizedCategoryIds.length === 0) {
      return NextResponse.json(
        { success: false, message: 'Name, price, and at least one category are required' },
        { status: 400 }
      );
    }

    const slug = `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '')}-${Date.now().toString().slice(-4)}`;
    const parsedOrder =
      order !== undefined && order !== '' && Number.isFinite(Number(order))
        ? Math.trunc(Number(order))
        : 1000;

    const product = await prisma.product.create({
      data: {
        name,
        slug,
        description: description || '',
        price: parseFloat(price),
        oldPrice: oldPrice ? parseFloat(oldPrice) : null,
        stock: parseInt(stock) || 0,
        images: Array.isArray(images) ? images : [],
        categoryId: normalizedCategoryIds[0],
        categories: {
          connect: normalizedCategoryIds.map((id) => ({ id })),
        },
        isFeatured: Boolean(isFeatured),
        order: parsedOrder,
      },
      include: { category: true, categories: true },
    });

    invalidateCacheTags(['products', 'categories', 'home'], ['/', '/products']);

    return NextResponse.json({ success: true, data: product });
  } catch (error: any) {
    console.error('Create product error:', error);
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  const authError = await requireAdmin(request);
  if (authError) return authError;

  try {
    const body = await request.json();

    if (Array.isArray(body?.items)) {
      const updates = body.items
        .filter((item: any) => item?.id && Number.isFinite(Number(item.order)))
        .map((item: any) => ({
          id: String(item.id),
          order: Math.trunc(Number(item.order)),
        }));

      if (updates.length === 0) {
        return NextResponse.json(
          { success: false, message: 'Valid product order items required' },
          { status: 400 }
        );
      }

      const updatedProducts = await prisma.$transaction(
        updates.map((u: { id: string; order: number }) =>
          prisma.product.update({
            where: { id: u.id },
            data: { order: u.order },
            select: { slug: true },
          })
        )
      );

      const slugTags = updatedProducts.map((p) => `product:${p.slug}`);
      invalidateCacheTags(['products', 'categories', 'home', ...slugTags], ['/', '/products']);
      return NextResponse.json({ success: true });
    }

    const {
      id,
      name,
      description,
      price,
      oldPrice,
      stock,
      images,
      categoryId,
      categoryIds,
      isFeatured,
      order,
    } = body;

    if (!id) {
      return NextResponse.json({ success: false, message: 'Product ID required' }, { status: 400 });
    }

    let nextCategoryIds: string[] | undefined;
    if (Array.isArray(categoryIds)) {
      nextCategoryIds = Array.from(
        new Set(
          categoryIds
            .filter((cid: unknown): cid is string => typeof cid === 'string')
            .map((cid) => cid.trim())
            .filter(Boolean)
        )
      );
      if (nextCategoryIds.length === 0) {
        return NextResponse.json(
          { success: false, message: 'Select at least one category' },
          { status: 400 }
        );
      }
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
        ...(nextCategoryIds
          ? {
              categoryId: nextCategoryIds[0],
              categories: { set: nextCategoryIds.map((cid) => ({ id: cid })) },
            }
          : categoryId
          ? { categoryId }
          : {}),
        ...(isFeatured !== undefined && { isFeatured }),
        ...(order !== undefined &&
          order !== '' &&
          Number.isFinite(Number(order)) && { order: Math.trunc(Number(order)) }),
      },
      include: { category: true, categories: true },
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
  const authError = await requireAdmin(request);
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
