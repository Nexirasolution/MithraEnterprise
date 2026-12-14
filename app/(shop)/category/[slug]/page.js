import Link from 'next/link';
import { notFound } from 'next/navigation';
import { unstable_cache } from 'next/cache';
import { ShoppingBag } from 'lucide-react';
import ProductCard from '@/components/ProductCard';
import CategoryFilters from '@/components/CategoryFilters';
import { dbConnect } from '@/lib/mongodb';
import Product from '@/models/Product';
import Category from '@/models/Category';
import { toCardProduct } from '@/lib/cardProduct';
import { toVariantCards, inStockQuery } from '@/lib/variantCards';

// Theme: rose pink / champagne gold / maroon (keep in sync with the homepage)
const ROSE = '#D96B91';        // Rose Pink: primary (links, current page, icon)
const BLUSH = '#F8DDE6';       // Blush Pink: subcategory image placeholder
const PAPER = '#FDF2F5';       // Soft Pink: page background
const GOLD = '#D4AF37';        // Champagne Gold: subcategory rings
const MAROON = '#702D24';      // Deep Maroon: headings
const INK = '#4A211B';         // Dark Brown: primary text
const INK_SOFT = '#8A5F58';    // muted brown: secondary text
const ROSE_GOLD = '#B76E79';   // Rose Gold: borders
const FONT_SERIF = "Georgia, 'Times New Roman', serif";

const PAGE_SIZE = 24; // products per page (each shows one card per variant)
const MAX_PAGE = 100; // stops bots from creating endless cache entries

// Sort values the <Filters> dropdown can produce -> Mongo sort
const SORT_MAP = {
  newest: { createdAt: -1 },
  priceLow: { basePrice: 1 },
  priceHigh: { basePrice: -1 },
  popular: { soldCount: -1 },
  rating: { rating: -1 },
};

// ASSUMPTION: adjust these field names to match your /api/products route
const FLAG_QUERY = {
  bestseller: { isBestSeller: true },
  topseller: { isTopSeller: true },
  newarrival: { isActiveSeller: true },
};

function flagToSortValue(flag) {
  if (flag === 'bestseller') return 'bestselling';
  if (flag === 'newarrival') return 'newarrival';
  return 'newest';
}

function sortToApiSort(sort) {
  if (sort === 'newarrival') return 'newest';
  if (sort === 'bestselling') return 'popular';
  return SORT_MAP[sort] ? sort : 'newest';
}

// One cached read replaces the two browser -> API calls the old page made.
// The arguments are part of the cache key. Cached for 10 minutes; call
// revalidateTag('products') / revalidateTag('categories') after admin edits.
const getCategoryPageData = unstable_cache(
  async (slug, apiSort, flag, page) => {
    await dbConnect();

    const category = await Category.findOne({ slug, isActive: true })
      .populate('parent', 'name slug')
      .lean();
    if (!category) return null;

    const subs = await Category.find({ parent: category._id, isActive: true })
      .select('name slug image')
      .lean();

    // A main category also shows products from its subcategories
    const categoryIds = [category._id, ...subs.map((s) => s._id)];
    const query = {
      isActive: true,
      category: { $in: categoryIds },
      ...(FLAG_QUERY[flag] || {}),
      ...inStockQuery(),
    };

    const [products, total] = await Promise.all([
      Product.find(query)
        // Only what the card needs, with ALL variants
        .select({ slug: 1, name: 1, basePrice: 1, variants: 1 })
        .sort({ ...SORT_MAP[apiSort], _id: -1 }) // _id keeps page order stable
        .skip((page - 1) * PAGE_SIZE)
        .limit(PAGE_SIZE)
        .lean(),
      Product.countDocuments(query),
    ]);

    // JSON round-trip strips ObjectIds so the data can go to client components
    const plain = JSON.parse(JSON.stringify({ category, subs, products }));
    return {
      category: {
        name: plain.category.name,
        slug: plain.category.slug,
        description: plain.category.description || '',
        parent: plain.category.parent
          ? { name: plain.category.parent.name, slug: plain.category.parent.slug }
          : null,
      },
      subcategories: plain.subs,
      // One card per variant, each with its own stock
      cards: toVariantCards(plain.products, (p) => toCardProduct(p)),
      total,
    };
  },
  ['category-page', 'in-stock'], // new key, so old cached cards are not reused
  { revalidate: 600, tags: ['products', 'categories'] }
);

function parseParams(sp) {
  const flag = FLAG_QUERY[sp?.flag] ? sp.flag : null;
  // ?sort= wins if valid, otherwise the flag decides the sort (as before)
  const sortValue = SORT_MAP[sp?.sort] ? sp.sort : flagToSortValue(flag);
  const page = Math.min(Math.max(parseInt(sp?.page, 10) || 1, 1), MAX_PAGE);
  return { flag, sortValue, apiSort: sortToApiSort(sortValue), page };
}

function buildHeading(flag, name) {
  const suffix = name ? ` in ${name}` : '';
  if (flag === 'bestseller') return `Best Sellers${suffix}`;
  if (flag === 'topseller') return `Top Sellers${suffix}`;
  if (flag === 'newarrival') return `New Arrivals${suffix}`;
  return name || 'Products';
}

export async function generateMetadata({ params, searchParams }) {
  const { slug } = await params; // on Next 14 use: const { slug } = params;
  const sp = await searchParams;
  const { flag, apiSort, page } = parseParams(sp);
  const data = await getCategoryPageData(slug, apiSort, flag, page); // cache hit, no extra query
  if (!data) return {};
  return {
    title: buildHeading(flag, data.category.name),
    description: data.category.description || undefined,
  };
}

export default async function CategoryPage({ params, searchParams }) {
  const { slug } = await params; // on Next 14 use: const { slug } = params;
  const sp = await searchParams;
  const { flag, sortValue, apiSort, page } = parseParams(sp);

  const data = await getCategoryPageData(slug, apiSort, flag, page);
  if (!data) notFound();

  const { category, subcategories, cards, total } = data;
  const heading = buildHeading(flag, category.name);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  function pageHref(n) {
    const qs = new URLSearchParams();
    if (flag) qs.set('flag', flag);
    if (SORT_MAP[sp?.sort] && sp.sort !== 'newest') qs.set('sort', sp.sort);
    qs.set('page', String(n));
    return `/category/${slug}?${qs.toString()}`;
  }

  const navLink = 'font-semibold transition-colors text-[#D96B91] hover:text-[#C77A91]';
  const navDisabled = { color: INK_SOFT, opacity: 0.4 };

  return (
    <div style={{ background: PAPER }}>
      <div className="max-w-7xl mx-auto px-4 py-6">

        {/* Back-to-parent breadcrumb, for when we're viewing a subcategory */}
        {category.parent && (
          <Link
            href={`/category/${category.parent.slug}`}
            className="text-sm inline-flex items-center gap-1 mb-3 transition-colors text-[#8A5F58] hover:text-[#D96B91]"
          >
            ← {category.parent.name}
          </Link>
        )}

        <div className="mb-6">
          <h1
            className="text-2xl sm:text-3xl font-semibold tracking-tight"
            style={{ color: MAROON, fontFamily: FONT_SERIF }}
          >
            {heading}
          </h1>

          {category.description && (
            <p className="text-sm mt-1.5" style={{ color: INK_SOFT }}>{category.description}</p>
          )}
        </div>

        {/* Subcategory nav: wraps onto new rows, no horizontal scroll */}
        {subcategories.length > 0 && (
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-x-3 gap-y-5 mb-6">
            {subcategories.map((sub) => (
              <Link
                key={sub._id}
                href={`/category/${sub.slug}`}
                prefetch={false}
                className="min-w-0 flex flex-col items-center gap-2 group"
              >
                <div
                  className="w-20 h-20 sm:w-24 sm:h-24 rounded-full overflow-hidden"
                  style={{ background: BLUSH, border: `1.5px solid ${GOLD}` }}
                >
                  {sub.image && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={sub.image}
                      alt={sub.name}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                    />
                  )}
                </div>
                <span
                  className="text-xs font-medium text-center leading-tight break-words max-w-full transition-colors group-hover:text-[#C77A91]"
                  style={{ color: INK }}
                >
                  {sub.name}
                </span>
              </Link>
            ))}
          </div>
        )}

        <CategoryFilters sort={sortValue} />

        {cards.length === 0 ? (
          <div className="text-center py-20">
            <ShoppingBag size={32} strokeWidth={1.5} className="mx-auto" style={{ color: ROSE, opacity: 0.7 }} />
            <p className="mt-3 text-base font-medium" style={{ color: MAROON }}>
              No products found in this category yet.
            </p>
            <p className="text-sm mt-1" style={{ color: INK_SOFT }}>
              Check back soon. New arrivals every week!
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 mt-4">
            {cards.map((p, i) => (
              // First row loads first (it is above the fold)
              <ProductCard key={p.cardKey || p._id} product={p} priority={page === 1 && i < 2} />
            ))}
          </div>
        )}

        {totalPages > 1 && (
          <nav
            className="mt-12 pt-6 flex items-center justify-center gap-6 text-sm"
            style={{ borderTop: `1px solid ${ROSE_GOLD}40` }}
            aria-label="Pagination"
          >
            {page > 1 ? (
              <Link href={pageHref(page - 1)} prefetch={false} className={navLink}>
                ← Previous
              </Link>
            ) : (
              <span style={navDisabled}>← Previous</span>
            )}
            <span className="text-xs tracking-wide" style={{ color: INK_SOFT }}>
              Page <span style={{ color: ROSE, fontWeight: 600 }}>{page}</span> of {totalPages}
            </span>
            {page < totalPages ? (
              <Link href={pageHref(page + 1)} prefetch={false} className={navLink}>
                Next →
              </Link>
            ) : (
              <span style={navDisabled}>Next →</span>
            )}
          </nav>
        )}
      </div>
    </div>
  );
}