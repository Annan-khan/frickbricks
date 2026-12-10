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

export async function PUT(request: Request) {
  const authError = await requireAdmin();
  if (authError) return authError;

  try {
    const body = await request.json();
    const { id, status } = body;

    if (!id || !status) {
      return NextResponse.json({ success: false, message: 'ID and status required' }, { status: 400 });
    }

    const updated = await prisma.order.update({
      where: { id },
      data: { status },
    });

    return NextResponse.json({ success: true, data: updated });
  } catch (error: any) {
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
      return NextResponse.json({ success: false, message: 'Order ID required' }, { status: 400 });
    }

    await prisma.$transaction(async (tx) => {
      await tx.orderItem.deleteMany({
        where: { orderId: id },
      });
      await tx.order.delete({
        where: { id },
      });
    });

    return NextResponse.json({ success: true, message: 'Order deleted successfully' });
  } catch (error: any) {
    console.error('Delete order error:', error);
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}
