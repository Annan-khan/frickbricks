import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/admin-auth';
import { getCacheControlHeader, invalidateCacheTags } from '@/lib/cache';
import { fetchCategoriesList } from '@/lib/data';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const fresh = searchParams.get('fresh') === '1';
    const categories = await fetchCategoriesList(fresh);

    return NextResponse.json(
      { success: true, data: categories },
      { headers: getCacheControlHeader(fresh, 60, 600) }
    );
  } catch (error: any) {
    console.error('Fetch categories error:', error);
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const authError = await requireAdmin(request);
  if (authError) return authError;

  try {
    const body = await request.json();
    const { name, image, description, order } = body;

    if (!name) {
      return NextResponse.json({ success: false, message: 'Name is required' }, { status: 400 });
    }

    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');
    const parsedOrder =
      order !== undefined && order !== '' && Number.isFinite(Number(order))
        ? Math.trunc(Number(order))
        : 1000;

    const category = await prisma.category.create({
      data: {
        name,
        slug,
        image: image || null,
        description: description || null,
        order: parsedOrder,
      },
    });

    invalidateCacheTags(['categories', 'products', 'home'], ['/', '/products', '/categories']);

    return NextResponse.json({ success: true, data: category });
  } catch (error: any) {
    console.error('Create category error:', error);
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
          { success: false, message: 'Valid category order items required' },
          { status: 400 }
        );
      }

      await prisma.$transaction(
        updates.map((u: { id: string; order: number }) =>
          prisma.category.update({
            where: { id: u.id },
            data: { order: u.order },
          })
        )
      );

      invalidateCacheTags(['categories', 'products', 'home'], ['/', '/products', '/categories']);
      return NextResponse.json({ success: true });
    }

    const { id, name, image, description, order } = body;
    if (!id) {
      return NextResponse.json({ success: false, message: 'Category ID required' }, { status: 400 });
    }

    const updated = await prisma.category.update({
      where: { id },
      data: {
        ...(name && { name }),
        ...(image !== undefined && { image }),
        ...(description !== undefined && { description }),
        ...(order !== undefined &&
          order !== '' &&
          Number.isFinite(Number(order)) && { order: Math.trunc(Number(order)) }),
      },
    });

    invalidateCacheTags(['categories', 'products', 'home'], ['/', '/products', '/categories']);
    return NextResponse.json({ success: true, data: updated });
  } catch (error: any) {
    console.error('Update category error:', error);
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

    await prisma.$transaction(async (tx) => {
      // Find all products whose primary or secondary category matches `id`
      const relatedProducts = await tx.product.findMany({
        where: {
          OR: [{ categoryId: id }, { categories: { some: { id } } }],
        },
        select: {
          id: true,
          categoryId: true,
          categories: { select: { id: true } },
        },
      });

      const exclusiveProductIds: string[] = [];

      for (const prod of relatedProducts) {
        const remainingCatIds = Array.from(
          new Set([prod.categoryId, ...prod.categories.map((c) => c.id)])
        ).filter((cid) => cid !== id);

        if (remainingCatIds.length > 0) {
          await tx.product.update({
            where: { id: prod.id },
            data: {
              ...(prod.categoryId === id ? { categoryId: remainingCatIds[0] } : {}),
              categories: { disconnect: { id } },
            },
          });
        } else {
          exclusiveProductIds.push(prod.id);
        }
      }

      if (exclusiveProductIds.length > 0) {
        await tx.orderItem.deleteMany({
          where: { productId: { in: exclusiveProductIds } },
        });
        await tx.product.deleteMany({
          where: { id: { in: exclusiveProductIds } },
        });
      }

      await tx.category.delete({
        where: { id },
      });
    });

    invalidateCacheTags(['categories', 'products', 'home'], ['/', '/products', '/categories']);

    return NextResponse.json({ success: true, message: 'Category deleted successfully' });
  } catch (error: any) {
    console.error('Delete category error:', error);
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}
