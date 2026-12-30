import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/admin-auth';
import { invalidateCacheTags } from '@/lib/cache';
import { getDeliveryOption } from '@/lib/delivery';

export async function GET() {
  const authError = await requireAdmin();
  if (authError) return authError;

  try {
    const orders = await prisma.order.findMany({
      include: {
        items: {
          include: { product: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
    return NextResponse.json(
      { success: true, data: orders },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error: any) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      customerName,
      customerEmail,
      customerPhone,
      address,
      city,
      deliveryZone,
      notes,
      items,
    } = body;

    if (!customerName || !customerPhone || !address || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        { success: false, message: 'Missing required order details' },
        { status: 400 }
      );
    }

    // Normalize and validate item quantities
    const normalizedItems = items.map((item: any) => ({
      productId: String(item.productId || ''),
      quantity: Number(item.quantity),
      price: Number(item.price),
    }));

    for (const item of normalizedItems) {
      if (
        !item.productId ||
        !Number.isInteger(item.quantity) ||
        item.quantity < 1 ||
        item.quantity > 99 ||
        !Number.isFinite(item.price) ||
        item.price < 0
      ) {
        return NextResponse.json(
          { success: false, message: 'Invalid order item quantity or price' },
          { status: 400 }
        );
      }
    }

    // Aggregate quantities per productId in case the same item appears twice
    const qtyByProduct = new Map<string, number>();
    for (const item of normalizedItems) {
      qtyByProduct.set(item.productId, (qtyByProduct.get(item.productId) ?? 0) + item.quantity);
    }

    const productIds = Array.from(qtyByProduct.keys());
    const existingProducts = await prisma.product.findMany({
      where: { id: { in: productIds } },
      select: { id: true, slug: true, name: true, price: true, stock: true },
    });

    const productMap = new Map(existingProducts.map((p) => [p.id, p]));
    const missingItems = normalizedItems.filter((item) => !productMap.has(item.productId));
    if (missingItems.length > 0) {
      return NextResponse.json(
        {
          success: false,
          message:
            'Some cart items are unavailable or out of date. Please refresh and try again.',
        },
        { status: 400 }
      );
    }

    // Execute order creation and atomic stock decrement inside a single transaction
    const order = await prisma.$transaction(async (tx) => {
      for (const [productId, requiredQty] of qtyByProduct.entries()) {
        const updatedCount = await tx.product.updateMany({
          where: {
            id: productId,
            stock: { gte: requiredQty },
          },
          data: {
            stock: { decrement: requiredQty },
          },
        });

        if (updatedCount.count === 0) {
          const prod = productMap.get(productId);
          throw new Error(`INSUFFICIENT_STOCK:${prod?.name || 'Product'}`);
        }
      }

      const computedSubtotal = normalizedItems.reduce((sum, item) => {
        const prod = productMap.get(item.productId)!;
        return sum + prod.price * item.quantity;
      }, 0);

      const deliveryOption = getDeliveryOption(deliveryZone || city);
      const deliveryCharge = deliveryOption.charge;
      const finalTotal = computedSubtotal + deliveryCharge;

      return tx.order.create({
        data: {
          customerName: String(customerName).trim(),
          customerEmail: customerEmail ? String(customerEmail).trim() : 'guest@figbricks.com',
          customerPhone: String(customerPhone).trim(),
          address: String(address).trim(),
          city: deliveryOption.label,
          deliveryCharge,
          notes: notes ? String(notes).trim() : '',
          totalAmount: finalTotal,
          items: {
            create: normalizedItems.map((item) => ({
              productId: item.productId,
              quantity: item.quantity,
              price: productMap.get(item.productId)!.price,
            })),
          },
        },
        include: { items: true },
      });
    });

    const productTags = existingProducts.map((p) => `product:${p.slug}`);
    invalidateCacheTags(['products', 'home', ...productTags], ['/', '/products']);

    return NextResponse.json({ success: true, data: order });
  } catch (error: any) {
    if (typeof error?.message === 'string' && error.message.startsWith('INSUFFICIENT_STOCK:')) {
      const productName = error.message.split(':')[1] || 'Item';
      return NextResponse.json(
        { success: false, message: `${productName} does not have enough stock available.` },
        { status: 409 }
      );
    }
    console.error('Create order error:', error);
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}

const VALID_ORDER_STATUSES = new Set([
  'PENDING',
  'CONFIRMED',
  'SHIPPED',
  'DELIVERED',
  'CANCELLED',
]);

function aggregateProductQuantities(
  items: Array<{ productId: string; quantity: number }>
): Map<string, number> {
  const qtyByProduct = new Map<string, number>();
  for (const item of items) {
    qtyByProduct.set(item.productId, (qtyByProduct.get(item.productId) ?? 0) + item.quantity);
  }
  return qtyByProduct;
}

export async function PUT(request: Request) {
  const authError = await requireAdmin(request);
  if (authError) return authError;

  try {
    const body = await request.json();
    const id = typeof body?.id === 'string' ? body.id.trim() : '';
    const status = typeof body?.status === 'string' ? body.status.trim().toUpperCase() : '';

    if (!id || !status) {
      return NextResponse.json({ success: false, message: 'ID and status required' }, { status: 400 });
    }

    if (!VALID_ORDER_STATUSES.has(status)) {
      return NextResponse.json({ success: false, message: 'Invalid order status' }, { status: 400 });
    }

    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.order.findUnique({
        where: { id },
        select: {
          id: true,
          status: true,
          items: {
            select: {
              productId: true,
              quantity: true,
              product: { select: { slug: true, name: true } },
            },
          },
        },
      });

      if (!existing) {
        return { notFound: true as const };
      }

      const qtyByProduct = aggregateProductQuantities(existing.items);
      let stockChanged = false;

      if (existing.status !== 'CANCELLED' && status === 'CANCELLED') {
        for (const [productId, qty] of qtyByProduct.entries()) {
          await tx.product.updateMany({
            where: { id: productId },
            data: { stock: { increment: qty } },
          });
        }
        stockChanged = qtyByProduct.size > 0;
      } else if (existing.status === 'CANCELLED' && status !== 'CANCELLED') {
        for (const [productId, qty] of qtyByProduct.entries()) {
          const decremented = await tx.product.updateMany({
            where: { id: productId, stock: { gte: qty } },
            data: { stock: { decrement: qty } },
          });
          if (decremented.count === 0) {
            const prodName =
              existing.items.find((i) => i.productId === productId)?.product?.name || 'Product';
            throw new Error(`INSUFFICIENT_STOCK:${prodName}`);
          }
        }
        stockChanged = qtyByProduct.size > 0;
      }

      const updated = await tx.order.update({
        where: { id },
        data: { status: status as 'PENDING' | 'CONFIRMED' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED' },
      });

      const productTags = Array.from(
        new Set(
          existing.items
            .map((i) => i.product?.slug)
            .filter((s): s is string => Boolean(s))
            .map((slug) => `product:${slug}`)
        )
      );

      return { notFound: false as const, updated, stockChanged, productTags };
    });

    if (result.notFound) {
      return NextResponse.json({ success: false, message: 'Order not found' }, { status: 404 });
    }

    if (result.stockChanged) {
      invalidateCacheTags(
        ['products', 'home', ...result.productTags],
        ['/', '/products']
      );
    }

    return NextResponse.json({ success: true, data: result.updated });
  } catch (error: any) {
    if (typeof error?.message === 'string' && error.message.startsWith('INSUFFICIENT_STOCK:')) {
      const productName = error.message.split(':')[1] || 'Item';
      return NextResponse.json(
        {
          success: false,
          message: `Cannot reactivate order: ${productName} does not have enough stock.`,
        },
        { status: 409 }
      );
    }
    console.error('Update order error:', error);
    return NextResponse.json({ success: false, message: 'Failed to update order' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const authError = await requireAdmin(request);
  if (authError) return authError;

  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ success: false, message: 'Order ID required' }, { status: 400 });
    }

    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.order.findUnique({
        where: { id },
        select: {
          id: true,
          status: true,
          items: {
            select: {
              productId: true,
              quantity: true,
              product: { select: { slug: true } },
            },
          },
        },
      });

      if (!existing) {
        return { notFound: true as const };
      }

      let stockChanged = false;
      if (existing.status !== 'CANCELLED') {
        const qtyByProduct = aggregateProductQuantities(existing.items);
        for (const [productId, qty] of qtyByProduct.entries()) {
          await tx.product.updateMany({
            where: { id: productId },
            data: { stock: { increment: qty } },
          });
        }
        stockChanged = qtyByProduct.size > 0;
      }

      await tx.orderItem.deleteMany({
        where: { orderId: id },
      });
      await tx.order.delete({
        where: { id },
      });

      const productTags = Array.from(
        new Set(
          existing.items
            .map((i) => i.product?.slug)
            .filter((s): s is string => Boolean(s))
            .map((slug) => `product:${slug}`)
        )
      );

      return { notFound: false as const, stockChanged, productTags };
    });

    if (result.notFound) {
      return NextResponse.json({ success: false, message: 'Order not found' }, { status: 404 });
    }

    if (result.stockChanged) {
      invalidateCacheTags(
        ['products', 'home', ...result.productTags],
        ['/', '/products']
      );
    }

    return NextResponse.json({ success: true, message: 'Order deleted successfully' });
  } catch (error: any) {
    console.error('Delete order error:', error);
    return NextResponse.json({ success: false, message: 'Failed to delete order' }, { status: 500 });
  }
}
