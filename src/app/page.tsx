import React, { Suspense } from 'react';
import Link from 'next/link';
import { ShoppingBag, ArrowRight } from 'lucide-react';
import HeroBanner from '@/components/HeroBanner';
import CategoriesList from '@/components/CategoriesList';
import ProductSection from '@/components/ProductSection';
import { getHomeCatalogData } from '@/lib/data';

function HomeSkeleton() {
  return (
    <div className="w-full bg-white pb-16 animate-pulse">
      <div className="w-full aspect-[21/9] sm:aspect-[24/8] max-h-[440px] bg-gray-100" />
      <div className="max-w-7xl mx-auto px-4 py-8">
        <div className="h-7 w-40 bg-gray-100 rounded mx-auto mb-6" />
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3 sm:gap-4">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="h-28 sm:h-32 bg-gray-100 rounded-lg" />
          ))}
        </div>
      </div>
      <div className="max-w-7xl mx-auto px-4 py-8">
        <div className="h-7 w-48 bg-gray-100 rounded mx-auto mb-6" />
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4 sm:gap-6">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-64 bg-gray-100 rounded-xl" />
          ))}
        </div>
      </div>
    </div>
  );
}

async function HomeCatalog() {
  const { categories, banners, products } = await getHomeCatalogData();

  const categoriesWithProducts = categories
    .map((cat) => ({
      ...cat,
      products: products.filter(
        (p) =>
          p.categoryId === cat.id ||
          p.category?.slug === cat.slug ||
          p.categories?.some((c: any) => c.id === cat.id || c.slug === cat.slug)
      ),
    }))
    .filter((cat) => cat.products.length > 0);

  return (
    <div className="w-full bg-white pb-16">
      {/* 1. Hero Banner Slider */}
      <HeroBanner banners={banners} />

      {/* Shop by Products CTA */}
      <div className="max-w-7xl mx-auto px-4 pt-6 pb-2 flex justify-center">
        <Link
          href="/products"
          className="inline-flex items-center gap-2 bg-[#d91e18] hover:bg-[#b81410] !text-white font-bold text-sm px-6 py-2.5 rounded-md shadow-sm transition active:scale-95"
        >
          <ShoppingBag className="w-4 h-4" />
          Shop by Products
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>

      {/* 2. Categories Row */}
      <CategoriesList categories={categories} />

      {/* 3. Product Sections per Category */}
      <div className="space-y-6">
        {categoriesWithProducts.map((section) => (
          <ProductSection
            key={section.id}
            title={section.name}
            categorySlug={section.slug}
            products={section.products}
          />
        ))}
      </div>
    </div>
  );
}

export default function HomePage() {
  return (
    <Suspense fallback={<HomeSkeleton />}>
      <HomeCatalog />
    </Suspense>
  );
}
