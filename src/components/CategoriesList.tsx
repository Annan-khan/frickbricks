'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, ChevronUp } from 'lucide-react';
import { Category } from '@/types';

interface CategoriesListProps {
  categories: Category[];
}

export default function CategoriesList({ categories }: CategoriesListProps) {
  const [showAll, setShowAll] = useState(false);
  const sliderRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateScrollButtons = useCallback(() => {
    const el = sliderRef.current;
    if (!el || showAll) {
      setCanScrollLeft(false);
      setCanScrollRight(false);
      return;
    }
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, [showAll]);

  useEffect(() => {
    updateScrollButtons();
    window.addEventListener('resize', updateScrollButtons);
    return () => window.removeEventListener('resize', updateScrollButtons);
  }, [updateScrollButtons, categories.length]);

  const slideBy = (direction: -1 | 1) => {
    const el = sliderRef.current;
    if (!el) return;
    const distance = Math.max(el.clientWidth * 0.8, 220);
    el.scrollBy({ left: direction * distance, behavior: 'smooth' });
  };

  if (!categories || categories.length === 0) return null;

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
      <div className="flex items-center justify-between gap-2 mb-6">
        <div className="w-24 sm:w-28"></div>
        <h2 className="text-xl sm:text-2xl font-bold text-gray-900 text-center flex-1">
          Categories
        </h2>
        <div className="w-24 sm:w-28 flex justify-end">
          {categories.length > 2 && (
            <button
              type="button"
              onClick={() => setShowAll((prev) => !prev)}
              className={`bg-[#d91e18] hover:bg-[#b81410] !text-white text-xs sm:text-sm font-semibold px-3 py-1.5 rounded-md shadow-sm whitespace-nowrap flex items-center gap-0.5 transition cursor-pointer ${toggleBtnVisibility}`}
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

      {showAll ? (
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
      ) : (
        <div className="relative group/slider">
          {canScrollLeft && (
            <button
              type="button"
              onClick={() => slideBy(-1)}
              aria-label="Scroll categories left"
              className="hidden sm:flex absolute left-1 top-1/2 -translate-y-1/2 z-10 w-8 h-8 rounded-full bg-white/95 border border-gray-200 shadow-md items-center justify-center text-gray-700 hover:text-[#d91e18] hover:border-[#d91e18] transition cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          )}

          <div
            ref={sliderRef}
            onScroll={updateScrollButtons}
            className="flex gap-3 sm:gap-4 overflow-x-auto snap-x snap-mandatory scroll-smooth pb-1 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
          >
            {categories.map((cat) => (
              <Link
                key={cat.id}
                href={`/products?category=${cat.slug}`}
                className="group relative flex flex-col items-center justify-center bg-black rounded-lg overflow-hidden h-28 sm:h-32 border border-gray-900 shadow-sm hover:scale-[1.02] transition shrink-0 snap-start w-[44%] sm:w-[calc((100%-2rem)/3)] md:w-[calc((100%-4rem)/5)]"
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

          {canScrollRight && (
            <button
              type="button"
              onClick={() => slideBy(1)}
              aria-label="Scroll categories right"
              className="hidden sm:flex absolute right-1 top-1/2 -translate-y-1/2 z-10 w-8 h-8 rounded-full bg-white/95 border border-gray-200 shadow-md items-center justify-center text-gray-700 hover:text-[#d91e18] hover:border-[#d91e18] transition cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          )}
        </div>
      )}
    </section>
  );
}
