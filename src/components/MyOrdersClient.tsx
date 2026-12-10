'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Package,
  Search,
  RefreshCw,
  Clock,
  CheckCircle2,
  Truck,
  PackageCheck,
  XCircle,
  MapPin,
  Phone,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import { getSavedOrderIds, removeSavedOrderId, saveOrderId } from '@/lib/my-orders';

type OrderStatus = 'PENDING' | 'CONFIRMED' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED';

interface OrderItemSummary {
  id: string;
  quantity: number;
  price: number;
  product: {
    id: string;
    name: string;
    slug: string;
    images: string[];
  } | null;
}

interface CustomerOrder {
  id: string;
  customerName: string;
  customerPhone: string;
  address: string;
  city: string | null;
  deliveryCharge?: number;
  notes: string | null;
  totalAmount: number;
  status: OrderStatus;
  createdAt: string;
  updatedAt: string;
  items: OrderItemSummary[];
}

const PROGRESS_STEPS: { key: Exclude<OrderStatus, 'CANCELLED'>; label: string }[] = [
  { key: 'PENDING', label: 'Placed' },
  { key: 'CONFIRMED', label: 'Confirmed' },
  { key: 'SHIPPED', label: 'Shipped' },
  { key: 'DELIVERED', label: 'Delivered' },
];

const STATUS_BADGE: Record<
  OrderStatus,
  { label: string; classes: string; icon: React.ComponentType<{ className?: string }> }
> = {
  PENDING: {
    label: 'Pending Confirmation',
    classes: 'bg-amber-50 text-amber-800 border-amber-200',
    icon: Clock,
  },
  CONFIRMED: {
    label: 'Confirmed',
    classes: 'bg-blue-50 text-blue-800 border-blue-200',
    icon: CheckCircle2,
  },
  SHIPPED: {
    label: 'Shipped',
    classes: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    icon: Truck,
  },
  DELIVERED: {
    label: 'Delivered',
    classes: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    icon: PackageCheck,
  },
  CANCELLED: {
    label: 'Cancelled',
    classes: 'bg-rose-50 text-rose-800 border-rose-200',
    icon: XCircle,
  },
};

const fallbackSvg =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 80 80'%3E%3Crect width='80' height='80' fill='%23f9fafb'/%3E%3Ctext x='50%25' y='52%25' dominant-baseline='middle' text-anchor='middle' fill='%239ca3af' font-size='10' font-family='sans-serif'%3EFIG%3C/text%3E%3C/svg%3E";

export default function MyOrdersClient() {
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [orderCode, setOrderCode] = useState('');
  const [phone, setPhone] = useState('');
  const [searching, setSearching] = useState(false);
  const [lookupMessage, setLookupMessage] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  const fetchSavedOrders = useCallback(async (isRefresh = false) => {
    const savedIds = getSavedOrderIds();
    if (savedIds.length === 0) {
      setOrders([]);
      setLoading(false);
      setRefreshing(false);
      return;
    }

    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setLoadError(null);

    try {
      const res = await fetch('/api/orders/lookup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderIds: savedIds }),
        cache: 'no-store',
      });
      const data = await res.json();
      if (data.success && Array.isArray(data.data)) {
        setOrders(data.data);
      } else {
        setLoadError(data.message || 'Could not load your orders.');
      }
    } catch {
      setLoadError('Network error while loading your orders.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchSavedOrders();
  }, [fetchSavedOrders]);

  const handleFindOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setLookupMessage(null);
    setSearching(true);

    try {
      const res = await fetch('/api/orders/lookup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderCode, phone }),
        cache: 'no-store',
      });
      const data = await res.json();

      if (!data.success || !Array.isArray(data.data) || data.data.length === 0) {
        setLookupMessage({
          type: 'error',
          text: data.message || 'No matching order found. Double-check your Order ID and phone number.',
        });
        return;
      }

      const foundOrders: CustomerOrder[] = data.data;
      for (const found of foundOrders) {
        saveOrderId(found.id);
      }

      setOrders((prev) => {
        const byId = new Map<string, CustomerOrder>();
        for (const o of foundOrders) byId.set(o.id, o);
        for (const o of prev) {
          if (!byId.has(o.id)) byId.set(o.id, o);
        }
        return Array.from(byId.values()).sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
      });

      setOrderCode('');
      setPhone('');
      setLookupMessage({
        type: 'success',
        text: `Found order #${foundOrders[0].id.slice(0, 8)} and added it to your orders list.`,
      });
    } catch {
      setLookupMessage({
        type: 'error',
        text: 'Unable to look up order right now. Please try again.',
      });
    } finally {
      setSearching(false);
    }
  };

  const handleRemoveFromBrowser = (orderId: string) => {
    removeSavedOrderId(orderId);
    setOrders((prev) => prev.filter((o) => o.id !== orderId));
  };

  const inputClasses =
    'w-full px-3 py-2 border border-gray-300 rounded-md text-sm text-gray-900 bg-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#d91e18] focus:border-[#d91e18]';

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <Package className="w-6 h-6 text-[#d91e18]" />
            My Orders
          </h1>
          <p className="text-xs sm:text-sm text-gray-500 mt-1">
            View orders placed on this device or look up an order from another device.
          </p>
        </div>

        {orders.length > 0 && (
          <button
            type="button"
            onClick={() => fetchSavedOrders(true)}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-gray-200 bg-white text-xs font-semibold text-gray-700 hover:border-[#d91e18] hover:text-[#d91e18] transition disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            {refreshing ? 'Refreshing...' : 'Refresh Status'}
          </button>
        )}
      </div>

      {/* Find an Order Form */}
      <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 sm:p-5 mb-8">
        <h2 className="text-sm font-bold text-gray-900 flex items-center gap-2 mb-1">
          <Search className="w-4 h-4 text-[#d91e18]" />
          Find an Order
        </h2>
        <p className="text-xs text-gray-500 mb-3">
          Ordered on another device? Enter your Order ID (e.g. <span className="font-mono font-semibold text-gray-700">#cm4x9abc</span>) and the phone number used at checkout.
        </p>

        <form onSubmit={handleFindOrder} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="text"
            placeholder="Order ID (e.g. #ab12cd34)"
            value={orderCode}
            onChange={(e) => setOrderCode(e.target.value)}
            required
            className={inputClasses}
            style={{ color: '#111827', backgroundColor: '#ffffff' }}
          />
          <input
            type="tel"
            placeholder="Phone Number (e.g. 017xxxxxxxx)"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            required
            className={inputClasses}
            style={{ color: '#111827', backgroundColor: '#ffffff' }}
          />
          <button
            type="submit"
            disabled={searching}
            className="bg-[#d91e18] hover:bg-[#b81410] text-white font-semibold text-sm px-4 py-2 rounded-md transition disabled:opacity-50 flex items-center justify-center gap-2"
          >
            <Search className="w-4 h-4" />
            {searching ? 'Checking...' : 'Find Order'}
          </button>
        </form>

        {lookupMessage && (
          <div
            className={`mt-3 text-xs font-medium px-3 py-2 rounded border ${
              lookupMessage.type === 'error'
                ? 'bg-rose-50 text-rose-700 border-rose-200'
                : 'bg-emerald-50 text-emerald-700 border-emerald-200'
            }`}
          >
            {lookupMessage.text}
          </div>
        )}
      </div>

      {/* Orders List */}
      {loading ? (
        <div className="py-16 flex flex-col items-center justify-center gap-3">
          <div className="animate-spin rounded-full h-9 w-9 border-b-2 border-[#d91e18]" />
          <p className="text-xs text-gray-500">Loading your orders...</p>
        </div>
      ) : loadError ? (
        <div className="bg-rose-50 border border-rose-200 text-rose-700 rounded-xl p-6 text-center text-sm">
          {loadError}
        </div>
      ) : orders.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-2xl p-10 text-center flex flex-col items-center">
          <div className="w-16 h-16 rounded-full bg-red-50 flex items-center justify-center mb-4">
            <ShoppingBag className="w-8 h-8 text-[#d91e18]" />
          </div>
          <h2 className="text-lg font-bold text-gray-900">No Placed Orders Saved Yet</h2>
          <p className="text-xs sm:text-sm text-gray-500 mt-1 max-w-md">
            Any order you place on this browser will automatically appear here. You can also search for an earlier order above using your Order ID and phone number.
          </p>
          <Link
            href="/"
            className="mt-5 bg-[#d91e18] hover:bg-[#b81410] text-white font-semibold text-sm px-6 py-2.5 rounded-md transition"
          >
            Browse Minifigs
          </Link>
        </div>
      ) : (
        <div className="space-y-6">
          {orders.map((order) => {
            const badge = STATUS_BADGE[order.status] || STATUS_BADGE.PENDING;
            const StatusIcon = badge.icon;
            const activeStepIndex = PROGRESS_STEPS.findIndex((s) => s.key === order.status);

            return (
              <div
                key={order.id}
                className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm"
              >
                {/* Order Header */}
                <div className="bg-gray-50 border-b border-gray-200 px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
                    <div>
                      <span className="text-[11px] uppercase tracking-wider text-gray-500 block">
                        Order ID
                      </span>
                      <span className="font-mono font-bold text-sm text-[#d91e18]">
                        #{order.id.slice(0, 8)}
                      </span>
                    </div>
                    <div>
                      <span className="text-[11px] uppercase tracking-wider text-gray-500 block">
                        Placed On
                      </span>
                      <span className="text-xs font-medium text-gray-800">
                        {new Date(order.createdAt).toLocaleDateString('en-US', {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric',
                        })}
                      </span>
                    </div>
                    <div>
                      <span className="text-[11px] uppercase tracking-wider text-gray-500 block">
                        Total
                      </span>
                      <span className="text-sm font-bold text-gray-900">
                        ৳ {order.totalAmount}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-full border ${badge.classes}`}
                    >
                      <StatusIcon className="w-3.5 h-3.5" />
                      {badge.label}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveFromBrowser(order.id)}
                      className="p-1.5 text-gray-400 hover:text-rose-600 rounded transition"
                      title="Remove from this browser's list"
                      aria-label="Remove from browser history"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Progress Stepper */}
                {order.status !== 'CANCELLED' && (
                  <div className="px-4 sm:px-6 pt-4 pb-2 border-b border-gray-100">
                    <div className="grid grid-cols-4 gap-2">
                      {PROGRESS_STEPS.map((step, idx) => {
                        const completed = activeStepIndex >= idx;
                        return (
                          <div key={step.key} className="flex flex-col items-center text-center">
                            <div
                              className={`w-full h-1.5 rounded-full mb-1.5 transition ${
                                completed ? 'bg-[#d91e18]' : 'bg-gray-200'
                              }`}
                            />
                            <span
                              className={`text-[11px] font-semibold ${
                                completed ? 'text-gray-900' : 'text-gray-400'
                              }`}
                            >
                              {step.label}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Items + Delivery Info */}
                <div className="p-4 sm:p-6 grid grid-cols-1 md:grid-cols-12 gap-6">
                  <div className="md:col-span-7 divide-y divide-gray-100">
                    {order.items.map((item) => {
                      const img = item.product?.images?.[0] || fallbackSvg;
                      const name = item.product?.name || 'Minifigure';
                      const slug = item.product?.slug;

                      return (
                        <div key={item.id} className="py-2.5 first:pt-0 last:pb-0 flex items-center gap-3">
                          <div className="w-12 h-12 rounded-lg border border-gray-100 bg-white p-1 shrink-0 flex items-center justify-center">
                            <img src={img} alt={name} className="max-w-full max-h-full object-contain" />
                          </div>
                          <div className="flex-1 min-w-0">
                            {slug ? (
                              <Link
                                href={`/products/${slug}`}
                                className="text-sm font-semibold text-gray-900 hover:text-[#d91e18] truncate block"
                              >
                                {name}
                              </Link>
                            ) : (
                              <div className="text-sm font-semibold text-gray-900 truncate">{name}</div>
                            )}
                            <div className="text-xs text-gray-500">
                              Qty: <span className="font-semibold text-gray-800">{item.quantity}</span> × ৳ {item.price}
                            </div>
                          </div>
                          <div className="text-sm font-bold text-gray-900 shrink-0">
                            ৳ {item.price * item.quantity}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="md:col-span-5 bg-gray-50 rounded-lg p-3.5 text-xs space-y-2 border border-gray-100">
                    <div className="font-bold text-gray-800 uppercase tracking-wider text-[11px]">
                      Delivery Details
                    </div>
                    <div className="text-gray-800 font-semibold">{order.customerName}</div>
                    <div className="flex items-center gap-1.5 text-gray-600">
                      <Phone className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                      <span>{order.customerPhone}</span>
                    </div>
                    <div className="flex items-start gap-1.5 text-gray-600">
                      <MapPin className="w-3.5 h-3.5 text-gray-400 shrink-0 mt-0.5" />
                      <span className="break-words whitespace-pre-wrap leading-relaxed">
                        {order.address}
                        {order.city ? `, ${order.city}` : ''}
                      </span>
                    </div>
                    {typeof order.deliveryCharge === 'number' && order.deliveryCharge > 0 && (
                      <div className="text-gray-500">
                        Delivery Charge:{' '}
                        <span className="font-semibold text-gray-800">৳ {order.deliveryCharge}</span>
                      </div>
                    )}
                    <div className="pt-1 border-t border-gray-200 text-gray-500">
                      Payment: <span className="font-semibold text-gray-800">Cash on Delivery / bKash on delivery</span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
