import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

function normalizePhoneDigits(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  // Strip Bangladesh country code 880 / +88 prefix if present so 88017... matches 017...
  if (digits.startsWith('880') && digits.length >= 13) {
    return digits.slice(2);
  }
  return digits;
}

const orderSelect = {
  id: true,
  customerName: true,
  customerPhone: true,
  address: true,
  city: true,
  deliveryCharge: true,
  notes: true,
  totalAmount: true,
  status: true,
  createdAt: true,
  updatedAt: true,
  items: {
    select: {
      id: true,
      quantity: true,
      price: true,
      product: {
        select: {
          id: true,
          name: true,
          slug: true,
          images: true,
        },
      },
    },
  },
} as const;

export async function POST(request: Request) {
  try {
    const body = await request.json();

    // Mode 1: Fetch saved orders by full unguessable CUIDs stored in the buyer's browser
    if (Array.isArray(body?.orderIds)) {
      const filteredIds: string[] = (body.orderIds as unknown[])
        .filter((id): id is string => typeof id === 'string')
        .map((id) => id.trim())
        .filter((id) => id.length >= 20 && id.length <= 64);

      const validIds = Array.from(new Set<string>(filteredIds)).slice(0, 25);

      if (validIds.length === 0) {
        return NextResponse.json(
          { success: true, data: [] },
          { headers: { 'Cache-Control': 'no-store' } }
        );
      }

      const orders = await prisma.order.findMany({
        where: { id: { in: validIds } },
        select: orderSelect,
        orderBy: { createdAt: 'desc' },
      });

      return NextResponse.json(
        { success: true, data: orders },
        { headers: { 'Cache-Control': 'no-store' } }
      );
    }

    // Mode 2: Cross-device lookup requiring BOTH Order ID (short #xxxxxxxx or full) AND Phone Number
    const rawCode = typeof body?.orderCode === 'string' ? body.orderCode.trim().replace(/^#/, '') : '';
    const rawPhone = typeof body?.phone === 'string' ? body.phone.trim() : '';

    if (rawCode.length < 6 || rawCode.length > 64) {
      return NextResponse.json(
        { success: false, message: 'Please enter at least 6 characters of your Order ID (e.g. #ab12cd34).' },
        { status: 400 }
      );
    }

    const queryDigits = normalizePhoneDigits(rawPhone);
    if (queryDigits.length < 8) {
      return NextResponse.json(
        { success: false, message: 'Please enter a valid phone number used when placing the order.' },
        { status: 400 }
      );
    }

    const candidates = await prisma.order.findMany({
      where:
        rawCode.length >= 20
          ? { id: rawCode }
          : {
              id: {
                startsWith: rawCode,
                mode: 'insensitive',
              },
            },
      select: orderSelect,
      orderBy: { createdAt: 'desc' },
      take: 10,
    });

    const matched = candidates.filter((order) => {
      const orderDigits = normalizePhoneDigits(order.customerPhone);
      if (orderDigits === queryDigits) return true;
      const tailLen = Math.min(10, queryDigits.length, orderDigits.length);
      return tailLen >= 8 && orderDigits.slice(-tailLen) === queryDigits.slice(-tailLen);
    });

    if (matched.length === 0) {
      return NextResponse.json(
        {
          success: false,
          message: 'No matching order found. Please check your Order ID and phone number.',
        },
        { status: 404, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    return NextResponse.json(
      { success: true, data: matched },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error: any) {
    console.error('Order lookup error:', error);
    return NextResponse.json(
      { success: false, message: 'Unable to look up orders right now.' },
      { status: 500 }
    );
  }
}
