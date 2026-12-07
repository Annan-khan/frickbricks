'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ChevronRight, ChevronUp } from 'lucide-react';
import { Category } from '@/types';

interface CategoriesListProps {
  categories: Category[];
}

export default function CategoriesList({ categories }: CategoriesListProps) {
  const [showAll, setShowAll] = useState(false);

  if (!categories || categories.length === 0) return null;

  const displayedCategories = showAll ? categories : categories.slice(0, 5);

  const toggleBtnVisibility =
    categories.length > 5
      ? ''
      : categories.length > 3
      ? 'md:hidden'
      : categories.length === 3
      ? 'sm:hidden'
      : 'hidden';

  return (
    <section className="max-w-7xl mx-auto px-4 py-8 bg-white">
      <div className="flex items-center justify-between mb-6">
        <div className="w-20"></div>
        <h2 className="text-xl sm:text-2xl font-bold text-gray-900 text-center flex-1">
          Categories
        </h2>
        <div className="w-20 flex justify-end">
          {categories.length > 2 && (
            <button
              type="button"
              onClick={() => setShowAll((prev) => !prev)}
              className={`text-xs sm:text-sm font-semibold text-gray-700 hover:text-[#d91e18] flex items-center gap-0.5 transition cursor-pointer ${toggleBtnVisibility}`}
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
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3 sm:gap-4">
        {displayedCategories.map((cat, idx) => {
          const visibilityClass = showAll
            ? 'flex'
            : idx < 2
            ? 'flex'
            : idx === 2
            ? 'hidden sm:flex'
            : 'hidden md:flex';

          return (
            <Link
              key={cat.id}
              href={`/products?category=${cat.slug}`}
              className={`group relative ${visibilityClass} flex-col items-center justify-center bg-black rounded-lg overflow-hidden h-28 sm:h-32 border border-gray-900 shadow-sm hover:scale-[1.02] transition`}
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
          );
        })}
      </div>
    </section>
  );
}
