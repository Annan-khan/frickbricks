'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { X, ChevronRight, Layers, Home, ShoppingBag, Package } from 'lucide-react';
import { Category } from '@/types';

interface CategoriesSidebarProps {
  open: boolean;
  onClose: () => void;
  categories: Category[];
  loading: boolean;
}

export default function CategoriesSidebar({
  open,
  onClose,
  categories,
  loading,
}: CategoriesSidebarProps) {
  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex" role="dialog" aria-modal="true" aria-label="Categories Menu">
      {/* Dark backdrop */}
      <div
        className="fixed inset-0 bg-black/50 transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Slide-in Drawer */}
      <aside className="relative z-10 w-72 sm:w-80 max-w-[85vw] h-full bg-white shadow-2xl flex flex-col">
        {/* Drawer Header */}
        <div className="px-4 py-3.5 border-b border-gray-100 flex items-center justify-between bg-white">
          <div className="flex items-center gap-2">
            <Layers className="w-5 h-5 text-[#d91e18]" />
            <span className="text-base font-black tracking-wide text-gray-900 uppercase">
              Categories
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md text-gray-500 hover:text-[#d91e18] hover:bg-gray-100 transition cursor-pointer"
            aria-label="Close sidebar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Quick Links (helpful on mobile) */}
        <div className="px-3 py-2.5 border-b border-gray-100 bg-gray-50 grid grid-cols-3 gap-1.5 text-[11px] font-semibold">
          <Link
            href="/"
            onClick={onClose}
            className="flex items-center justify-center gap-1 py-1.5 px-2 rounded bg-white border border-gray-200 text-gray-700 hover:text-[#d91e18] hover:border-[#d91e18] transition"
          >
            <Home className="w-3.5 h-3.5" />
            Home
          </Link>
          <Link
            href="/products"
            onClick={onClose}
            className="flex items-center justify-center gap-1 py-1.5 px-2 rounded bg-white border border-gray-200 text-gray-700 hover:text-[#d91e18] hover:border-[#d91e18] transition"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            All Items
          </Link>
          <Link
            href="/my-orders"
            onClick={onClose}
            className="flex items-center justify-center gap-1 py-1.5 px-2 rounded bg-white border border-gray-200 text-gray-700 hover:text-[#d91e18] hover:border-[#d91e18] transition"
          >
            <Package className="w-3.5 h-3.5" />
            Orders
          </Link>
        </div>

        {/* Categories List */}
        <div className="flex-1 overflow-y-auto p-3 space-y-1">
          {loading && categories.length === 0 ? (
            <div className="py-10 flex justify-center">
              <div className="animate-spin rounded-full h-7 w-7 border-b-2 border-[#d91e18]" />
            </div>
          ) : categories.length === 0 ? (
            <p className="text-xs text-gray-500 text-center py-8">
              No categories available yet.
            </p>
          ) : (
            categories.map((cat) => (
              <Link
                key={cat.id}
                href={`/products?category=${cat.slug}`}
                onClick={onClose}
                className="flex items-center justify-between gap-3 p-2.5 rounded-lg hover:bg-red-50/70 group transition"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-md overflow-hidden bg-black shrink-0 flex items-center justify-center border border-gray-200">
                    {cat.image ? (
                      <img
                        src={cat.image}
                        alt={cat.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="text-white text-xs font-bold uppercase">
                        {cat.name.slice(0, 2)}
                      </span>
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-gray-900 group-hover:text-[#d91e18] truncate transition">
                      {cat.name}
                    </div>
                    {typeof cat._count?.products === 'number' && (
                      <div className="text-[11px] text-gray-400">
                        {cat._count.products} {cat._count.products === 1 ? 'item' : 'items'}
                      </div>
                    )}
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-gray-400 group-hover:text-[#d91e18] shrink-0 transition" />
              </Link>
            ))
          )}
        </div>

        {/* Drawer Footer */}
        <div className="p-3 border-t border-gray-100 bg-gray-50">
          <Link
            href="/categories"
            onClick={onClose}
            className="w-full py-2 px-4 rounded-md bg-[#d91e18] hover:bg-[#b81410] text-white text-xs font-bold flex items-center justify-center gap-1 transition"
          >
            View All Categories Page
            <ChevronRight className="w-4 h-4" />
          </Link>
        </div>
      </aside>
    </div>
  );
}
