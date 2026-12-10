'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Search, ShoppingCart, Mail, Phone, Package, Menu } from 'lucide-react';
import { useCart } from '@/lib/cart-context';
import { getSavedOrderIds, MY_ORDERS_UPDATED_EVENT } from '@/lib/my-orders';
import { Category } from '@/types';
import CategoriesSidebar from './CategoriesSidebar';

export default function Header() {
  const router = useRouter();
  const { cartCount } = useCart();
  const [searchTerm, setSearchTerm] = useState('');
  const [orderCount, setOrderCount] = useState(0);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loadingCategories, setLoadingCategories] = useState(false);

  useEffect(() => {
    const syncOrderCount = () => setOrderCount(getSavedOrderIds().length);
    syncOrderCount();
    window.addEventListener(MY_ORDERS_UPDATED_EVENT, syncOrderCount);
    window.addEventListener('storage', syncOrderCount);
    return () => {
      window.removeEventListener(MY_ORDERS_UPDATED_EVENT, syncOrderCount);
      window.removeEventListener('storage', syncOrderCount);
    };
  }, []);

  const loadCategories = async () => {
    setLoadingCategories(true);
    try {
      const res = await fetch('/api/categories');
      const data = await res.json();
      if (data.success && Array.isArray(data.data)) {
        setCategories(data.data);
      }
    } catch {
      // Ignore transient network errors
    } finally {
      setLoadingCategories(false);
    }
  };

  useEffect(() => {
    loadCategories();
  }, []);

  const handleOpenSidebar = () => {
    setSidebarOpen(true);
    if (categories.length === 0) {
      loadCategories();
    }
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchTerm.trim()) {
      router.push(`/products?search=${encodeURIComponent(searchTerm.trim())}`);
    }
  };

  return (
    <header className="w-full bg-white border-b border-gray-100 sticky top-0 z-50">
      {/* Top Bar */}
      <div className="bg-white border-b border-gray-100 text-xs text-gray-600 px-4 py-2">
        <div className="max-w-7xl mx-auto flex flex-wrap justify-between items-center gap-2">
          <div className="flex items-center gap-4">
            <a href="mailto:figbrickss@gmail.com" className="flex items-center gap-1.5 hover:text-red-600 transition text-white">
              <Mail className="w-3.5 h-3.5 text-gray-500" />
              <span className="text-gray-600">figbrickss@gmail.com</span>
            </a>
            <a
              href="tel:+8801625256699"
              className="hidden sm:flex items-center gap-1.5 text-gray-600 hover:text-red-600 transition"
            >
              <Phone className="w-3.5 h-3.5 text-gray-500" />
              <span>01625256699</span>
            </a>
          </div>
          <div className="flex items-center gap-4">
            <Link href="/wishlist" className="text-gray-600 hover:text-red-600 transition">
              My Wishlist (0)
            </Link>
            <span className="text-gray-300">|</span>
            <Link href="/my-orders" className="text-gray-600 hover:text-red-600 transition font-medium">
              My Orders{orderCount > 0 ? ` (${orderCount})` : ''}
            </Link>
          </div>
        </div>
      </div>

      {/* Main Nav Bar */}
      <div className="max-w-7xl mx-auto px-3 sm:px-4 py-3 sm:py-4 flex items-center justify-between gap-2 sm:gap-4 bg-white">
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={handleOpenSidebar}
            className="p-2 rounded-md border border-gray-200 text-gray-700 hover:text-[#d91e18] hover:border-[#d91e18] transition flex items-center gap-1.5 cursor-pointer"
            aria-label="Open Categories Sidebar"
            title="Browse Categories"
          >
            <Menu className="w-5 h-5" />
            <span className="hidden lg:inline text-xs font-bold">Categories</span>
          </button>

          {/* Brand Logo */}
          <Link href="/" className="flex items-center">
            <span className="text-xl sm:text-3xl font-black tracking-wider text-[#d91e18] uppercase hover:opacity-90">
              FIGBRICKS
            </span>
          </Link>
        </div>

        {/* Search Bar (Red border, matching screenshot) */}
        <form
          onSubmit={handleSearch}
          className="flex-1 max-w-2xl relative mx-1 sm:mx-4"
        >
          <div className="relative flex items-center">
            <input
              type="text"
              placeholder="Search product..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-4 pr-10 py-2 sm:py-2.5 text-sm text-white bg-black border-2 border-[#d91e18] rounded-md focus:outline-none focus:ring-1 focus:ring-[#d91e18] placeholder-white"

            />
            <button
              type="submit"
              className="absolute right-3 text-[#d91e18] hover:scale-110 transition"
              aria-label="Search"
            >
              <Search className="w-5 h-5" />
            </button>
          </div>
        </form>

        {/* Action icons */}
        <div className="flex items-center gap-3 sm:gap-5">
          <Link
            href="/my-orders"
            className="flex items-center gap-1.5 text-gray-800 hover:text-[#d91e18] transition"
            aria-label="My Orders"
            title="My Orders"
          >
            <div className="relative">
              <Package className="w-5 h-5 sm:w-6 sm:h-6 text-gray-700 hover:text-[#d91e18] transition" />
              {orderCount > 0 && (
                <span className="absolute -top-2 -right-2 bg-gray-900 text-white text-[10px] font-bold w-4 h-4 rounded-full flex items-center justify-center">
                  {orderCount}
                </span>
              )}
            </div>
            <span className="hidden md:inline text-xs font-semibold">My Orders</span>
          </Link>

          <Link
            href="/cart"
            className="flex items-center text-gray-800 hover:text-[#d91e18] relative group"
            aria-label="Shopping Cart"
          >
            <div className="relative">
              <ShoppingCart className="w-6 h-6 text-[#d91e18]" />
              <span className="absolute -top-2 -right-2 bg-[#d91e18] text-white text-[10px] font-bold w-4 h-4 rounded-full flex items-center justify-center">
                {cartCount}
              </span>
            </div>
          </Link>
        </div>
      </div>
      <CategoriesSidebar
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        categories={categories}
        loading={loadingCategories}
      />
    </header>
  );
}
