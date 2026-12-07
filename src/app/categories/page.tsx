import React, { Suspense } from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { getCategoriesPageData } from '@/lib/data';

export const metadata: Metadata = {
  title: 'Categories | FIGBRICKS',
  description: 'Browse all minifigure categories at Figbricks.',
};

async function CategoriesGrid() {
  const categories = await getCategoriesPageData();

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 bg-white">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">All Categories</h1>
        <p className="text-xs text-gray-500 mt-1">
          Showing {categories.length} categories
        </p>
      </div>

      {categories.length === 0 ? (
        <div className="text-center py-20 bg-white rounded-xl border border-gray-100">
          <p className="text-sm text-gray-600">No categories found.</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3 sm:gap-4">
          {categories.map((cat) => (
            <Link
              key={cat.id}
              href={`/products?category=${cat.slug}`}
              className="group relative flex flex-col items-center justify-center bg-black rounded-lg overflow-hidden h-28 sm:h-32 border border-gray-900 shadow-sm hover:scale-[1.02] transition"
            >
              {cat.image && (
                <img
                  src={cat.image}
                  alt={cat.name}
                  className="w-full h-full object-cover transition"
                />
              )}
              <div className="absolute inset-0 bg-black/40 group-hover:bg-black/20 flex items-end p-2 transition">
                <span className="text-white text-xs font-semibold truncate w-full text-center">
                  {cat.name}
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

export default function CategoriesPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm bg-white">Loading categories...</div>}>
      <CategoriesGrid />
    </Suspense>
  );
}
