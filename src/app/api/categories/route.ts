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
  const authError = await requireAdmin();
  if (authError) return authError;

  try {
    const body = await request.json();
    const { name, image, description } = body;

    if (!name) {
      return NextResponse.json({ success: false, message: 'Name is required' }, { status: 400 });
    }

    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');

    const category = await prisma.category.create({
      data: {
        name,
        slug,
        image: image || null,
        description: description || null,
      },
    });

    invalidateCacheTags(['categories', 'products', 'home'], ['/', '/products']);

    return NextResponse.json({ success: true, data: category });
  } catch (error: any) {
    console.error('Create category error:', error);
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

    await prisma.$transaction(async (tx) => {
      // Find all products in this category
      const products = await tx.product.findMany({
        where: { categoryId: id },
        select: { id: true },
      });
      const productIds = products.map((p) => p.id);

      if (productIds.length > 0) {
        // Delete order items for all products in this category first
        await tx.orderItem.deleteMany({
          where: { productId: { in: productIds } },
        });

        // Delete all products in this category
        await tx.product.deleteMany({
          where: { categoryId: id },
        });
      }

      // Delete the category itself
      await tx.category.delete({
        where: { id },
      });
    });

    invalidateCacheTags(['categories', 'products', 'home'], ['/', '/products']);

    return NextResponse.json({ success: true, message: 'Category deleted successfully' });
  } catch (error: any) {
    console.error('Delete category error:', error);
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}
