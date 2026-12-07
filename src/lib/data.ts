import { cacheLife, cacheTag } from 'next/cache';
import { prisma } from '@/lib/prisma';
import { cachedQuery } from '@/lib/cache';

export interface HomeCatalogData {
  categories: any[];
  banners: any[];
  products: any[];
  degraded: boolean;
}

/**
 * Fetches and caches the storefront home catalog inside Next.js Cache Components (`use cache`)
 * backed by single-flight coalescing + stale-on-error fallback so high traffic never overwhelms Postgres.
 */
export async function getHomeCatalogData(): Promise<HomeCatalogData> {
  'use cache';
  cacheTag('home', 'categories', 'banners', 'products');

  try {
    const data = await cachedQuery(
      'home:catalog',
      {
        ttlMs: 30_000,
        staleTtlMs: 300_000,
        tags: ['home', 'categories', 'banners', 'products'],
        timeoutMs: 8000,
      },
      async () => {
        const [categories, banners, products] = await Promise.all([
          prisma.category.findMany({
            orderBy: [{ order: 'asc' }, { createdAt: 'desc' }],
          }),
          prisma.banner.findMany({
            where: { isActive: true },
            orderBy: { order: 'asc' },
          }),
          prisma.product.findMany({
            include: {
              category: {
                select: { id: true, name: true, slug: true },
              },
              categories: {
                select: { id: true, name: true, slug: true },
              },
            },
            orderBy: [{ order: 'asc' }, { createdAt: 'desc' }],
          }),
        ]);

        return { categories, banners, products };
      }
    );

    cacheLife('minutes');
    return { ...data, degraded: false };
  } catch (error) {
    console.error('Home catalog fetch error:', error);
    // Keep failure cache short-lived (under 5m expire) so Next.js doesn't bake empty state into static shell
    cacheLife({ stale: 30, revalidate: 5, expire: 60 });
    return {
      categories: [],
      banners: [],
      products: [],
      degraded: true,
    };
  }
}

export async function fetchProductsList(params: {
  categorySlug?: string | null;
  search?: string | null;
  featured?: boolean;
  fresh?: boolean;
}) {
  const categorySlug = params.categorySlug?.trim() || '';
  const search = params.search?.trim().slice(0, 100) || '';
  const featured = Boolean(params.featured);

  const queryDb = () => {
    const andFilters: any[] = [];
    if (categorySlug) {
      andFilters.push({
        OR: [
          { category: { slug: categorySlug } },
          { categories: { some: { slug: categorySlug } } },
        ],
      });
    }
    if (search) {
      andFilters.push({
        OR: [
          { name: { contains: search, mode: 'insensitive' } },
          { description: { contains: search, mode: 'insensitive' } },
        ],
      });
    }
    if (featured) {
      andFilters.push({ isFeatured: true });
    }

    const where = andFilters.length > 0 ? { AND: andFilters } : {};

    return prisma.product.findMany({
      where,
      include: { category: true, categories: true },
      orderBy: [{ order: 'asc' }, { createdAt: 'desc' }],
    });
  };

  if (params.fresh) {
    return queryDb();
  }

  const key = `products:cat=${categorySlug}:q=${search.toLowerCase()}:feat=${featured ? 1 : 0}`;
  return cachedQuery(
    key,
    {
      ttlMs: 30_000,
      staleTtlMs: 300_000,
      tags: ['products', 'categories'],
    },
    queryDb
  );
}

export async function fetchProductBySlug(slug: string, fresh = false) {
  const queryDb = async () => {
    const product = await prisma.product.findUnique({
      where: { slug },
      include: {
        category: true,
        categories: true,
      },
    });

    if (!product) return null;

    const allCategoryIds = Array.from(
      new Set([product.categoryId, ...product.categories.map((c) => c.id)])
    );

    const related = await prisma.product.findMany({
      where: {
        NOT: { slug },
        OR: [
          { categoryId: { in: allCategoryIds } },
          { categories: { some: { id: { in: allCategoryIds } } } },
        ],
      },
      orderBy: [{ order: 'asc' }, { createdAt: 'desc' }],
      take: 4,
    });

    return {
      ...product,
      category: {
        ...product.category,
        products: related,
      },
    };
  };

  if (fresh) {
    return queryDb();
  }

  return cachedQuery(
    `product:slug=${slug}`,
    {
      ttlMs: 30_000,
      staleTtlMs: 300_000,
      tags: ['products', `product:${slug}`],
    },
    queryDb
  );
}

export async function fetchCategoriesList(fresh = false) {
  const queryDb = async () => {
    const rows = await prisma.category.findMany({
      include: {
        products: { select: { id: true } },
        listedProducts: { select: { id: true } },
      },
      orderBy: [{ order: 'asc' }, { createdAt: 'desc' }],
    });

    return rows.map(({ products, listedProducts, ...cat }) => {
      const uniqueProductIds = new Set([
        ...products.map((p) => p.id),
        ...listedProducts.map((p) => p.id),
      ]);
      return {
        ...cat,
        _count: { products: uniqueProductIds.size },
      };
    });
  };

  if (fresh) {
    return queryDb();
  }

  return cachedQuery(
    'categories:list',
    {
      ttlMs: 60_000,
      staleTtlMs: 600_000,
      tags: ['categories'],
    },
    queryDb
  );
}

export async function getCategoriesPageData() {
  'use cache';
  cacheTag('categories');

  try {
    const categories = await fetchCategoriesList();
    cacheLife('minutes');
    return categories;
  } catch (error) {
    console.error('Categories page fetch error:', error);
    cacheLife({ stale: 30, revalidate: 5, expire: 60 });
    return [];
  }
}

export async function fetchBannersList(fresh = false) {
  const queryDb = () =>
    prisma.banner.findMany({
      orderBy: { order: 'asc' },
    });

  if (fresh) {
    return queryDb();
  }

  return cachedQuery(
    'banners:list',
    {
      ttlMs: 60_000,
      staleTtlMs: 600_000,
      tags: ['banners'],
    },
    queryDb
  );
}
