'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ChevronRight, ChevronUp } from 'lucide-react';
import ProductCard from './ProductCard';
import { Product } from '@/types';

interface ProductSectionProps {
  title: string;
  categorySlug: string;
  products: Product[];
}

export default function ProductSection({ title, categorySlug, products }: ProductSectionProps) {
  const [showAll, setShowAll] = useState(false);

  if (!products || products.length === 0) return null;

  const displayedProducts = showAll ? products : products.slice(0, 8);

  const toggleBtnVisibility =
    products.length > 8
      ? ''
      : products.length > 6
      ? 'md:hidden'
      : products.length > 4
      ? 'sm:hidden'
      : 'hidden';

  return (
    <section className="max-w-7xl mx-auto px-4 py-8 bg-white border-b border-gray-100 last:border-none">
      <div className="flex items-center justify-center mb-6">
        <h2 className="text-xl sm:text-2xl font-bold text-gray-900 text-center">
          <Link
            href={`/products?category=${categorySlug}`}
            className="hover:text-[#d91e18] transition"
          >
            {title}
          </Link>
        </h2>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4 sm:gap-6 bg-white">
        {displayedProducts.map((product, idx) => {
          const visibilityClass = showAll
            ? 'block'
            : idx < 4
            ? 'block'
            : idx < 6
            ? 'hidden sm:block'
            : 'hidden md:block';

          return (
            <div key={product.id} className={visibilityClass}>
              <ProductCard product={product} />
            </div>
          );
        })}
      </div>

      {products.length > 4 && (
        <div className={`mt-5 flex justify-end ${toggleBtnVisibility}`}>
          <button
            type="button"
            onClick={() => setShowAll((prev) => !prev)}
            className="text-xs sm:text-sm font-semibold text-gray-700 hover:text-[#d91e18] border border-gray-200 hover:border-[#d91e18] bg-white px-4 py-1.5 rounded-md inline-flex items-center gap-1 transition cursor-pointer"
          >
            {showAll ? (
              <>
                Show Less <ChevronUp className="w-4 h-4" />
              </>
            ) : (
              <>
                View All <ChevronRight className="w-4 h-4" />
              </>
            )}
          </button>
        </div>
      )}
    </section>
  );
}
