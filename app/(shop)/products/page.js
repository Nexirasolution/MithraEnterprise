import Link from 'next/link';
import { unstable_cache } from 'next/cache';
import ProductCard from '@/components/ProductCard';
import Filters from '@/components/Filters';
import { dbConnect } from '@/lib/mongodb';
import Product from '@/models/Product';
import { toCardProduct } from '@/lib/cardProduct';
import { toVariantCards, inStockQuery } from '@/lib/variantCards';

// Theme: rose pink / champagne gold / maroon (keep in sync with the homepage)
const ROSE = '#D96B91';        // Rose Pink: primary (links, current page)
const PAPER = '#FDF2F5';       // Soft Pink: page background
const MAROON = '#702D24';      // Deep Maroon: headings
const INK_SOFT = '#8A5F58';    // muted Dark Brown: secondary text
const ROSE_GOLD = '#B76E79';   // Rose Gold: borders
const FONT_SERIF = "Georgia, 'Times New Roman', serif";

const PAGE_SIZE = 24; // products per page (each shows one card per in-stock variant)
const MAX_PAGE = 100; // stops bots from creating endless cache entries

const SORT_MAP = {
  newest: { createdAt: -1 },
  priceLow: { basePrice: 1 },
  priceHigh: { basePrice: -1 },
  popular: { soldCount: -1 },
  rating: { rating: -1 },
};

// Cached for 10 minutes per (sort, page). The arguments are part of the cache key.
// Call revalidateTag('products') when admin saves a product to refresh it at once.
const getProducts = unstable_cache(
  async (sort, page) => {
    await dbConnect();

    const query = { isActive: true, ...inStockQuery() };
    const sortStage = { ...SORT_MAP[sort], _id: -1 }; // _id keeps page order stable

    const [products, total] = await Promise.all([
      Product.find(query)
        // Only what the card needs, with ALL variants
        .select({ slug: 1, name: 1, basePrice: 1, variants: 1 })
        .sort(sortStage)
        .skip((page - 1) * PAGE_SIZE)
        .limit(PAGE_SIZE)
        .lean(),
      Product.countDocuments(query),
    ]);

    // JSON round-trip strips ObjectIds so the data can go to client components
    const plain = JSON.parse(JSON.stringify(products));

    return {
      // One card per in-stock variant
      cards: toVariantCards(plain, (p) => toCardProduct(p)),
      total,
    };
  },
  ['products-list', 'in-stock'], // new key, so old cached cards are not reused
  { revalidate: 600, tags: ['products'] }
);

export const metadata = {
  title: 'All Products | Mithraa Enterprises',
};

export default async function ProductsPage({ searchParams }) {
  const sp = await searchParams; // Next.js 15: searchParams is a Promise

  // Only accept known sort values and sane page numbers (keeps the cache small)
  const sort = SORT_MAP[sp?.sort] ? sp.sort : 'newest';
  const page = Math.min(Math.max(parseInt(sp?.page, 10) || 1, 1), MAX_PAGE);

  let cards = [];
  let total = 0;
  try {
    ({ cards, total } = await getProducts(sort, page));
  } catch (err) {
    console.error('ProductsPage error:', err);
  }

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const pageHref = (n) => `/products?sort=${sort}&page=${n}`;

  const navLink = 'font-semibold transition-colors text-[#D96B91] hover:text-[#C77A91]';
  const navDisabled = { color: INK_SOFT, opacity: 0.4 };

  return (
    <div style={{ background: PAPER }}>
      <section className="max-w-6xl mx-auto px-5 py-16">
        <div
          className="mb-10 pb-4 flex items-baseline justify-between flex-wrap gap-3"
          style={{ borderBottom: `1px solid ${ROSE_GOLD}40` }}
        >
          <h1
            className="text-3xl sm:text-4xl font-semibold tracking-tight"
            style={{ color: MAROON, fontFamily: FONT_SERIF }}
          >
            All Products
          </h1>
          <span className="text-xs tracking-wide" style={{ color: INK_SOFT }}>
            {total} {total === 1 ? 'product' : 'products'}
          </span>
        </div>

        <Filters sort={sort} />

        {cards.length === 0 ? (
          <p className="text-sm py-10 text-center" style={{ color: INK_SOFT }}>
            Nothing here yet. Check back soon.
          </p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-10 mt-6">
            {cards.map((p, i) => (
              // First row loads first (it is above the fold)
              <ProductCard key={p.cardKey || p._id} product={p} priority={page === 1 && i < 2} />
            ))}
          </div>
        )}

        {totalPages > 1 && (
          <nav className="mt-12 flex items-center justify-center gap-6 text-sm" aria-label="Pagination">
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
      </section>
    </div>
  );
}