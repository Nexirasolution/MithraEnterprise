import { dbConnect } from '@/lib/mongodb';
import Banner from '@/models/Banner';
import Product from '@/models/Product';
import Review from '@/models/Review';
import Combo from '@/models/Combo';
import Category from '@/models/Category';
import Settings from '@/models/Settings';
import Reel from '@/models/Reel';
import BannerCarousel from '@/components/BannerCarousel';
import ProductCard from '@/components/ProductCard';
import LiveSection from '@/components/LiveSection';
import ReviewSection from '@/components/ReviewSection';
import ReelsSection from '@/components/ReelsSection';
import Reveal from '@/components/Reveal';
import TopSellers from '@/components/TopSellers';

import Link from 'next/link';
import { Cormorant_Garamond, Jost } from 'next/font/google';
import { formatINR } from '@/lib/utils';
import { toCardProduct } from '@/lib/cardProduct';
import { liveDiscountQuery } from '@/lib/discount';
import { ArrowRight, Tag, Truck, ShieldCheck, Sparkles, Factory, Star, Quote, MessageCircle, Crown } from 'lucide-react';

// ISR: the page is built once and served from the CDN, then regenerated in the
// background at most every 10 minutes. Admin API routes call revalidatePath('/')
// on save so changes show instantly.
export const revalidate = 600;

const STORE_NAME = 'Mithraa Enterprises';
const WHATSAPP_NUMBER = (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || '919092955054').replace(/\D/g, '');

// Same fonts as the Navbar: elegant serif for headings, clean sans for body
const display = Cormorant_Garamond({ subsets: ['latin'], weight: ['500', '600', '700'], style: ['normal', 'italic'], display: 'swap' });
const sans = Jost({ subsets: ['latin'], weight: ['300', '400', '500', '600'], display: 'swap' });

// Design tokens: rose pink / champagne gold / maroon (keep in sync with Navbar)
const ROSE = '#D96B91';        // Rose Pink: primary
const BLUSH = '#F8DDE6';       // Blush Pink: soft fills
const PAPER = '#FDF2F5';       // Soft Pink: page background
const GOLD = '#D4AF37';        // Champagne Gold: accents
const MAROON = '#702D24';      // Deep Maroon: headings
const INK = '#4A211B';         // Dark Brown: text
const INK_FAINT = '#8A5F58';   // muted brown: secondary text
const CARD = '#FFFFFF';        // Pure White: cards
const GOLD_LIGHT = '#F5E6A8';  // Light Gold: highlights
const ROSE_GOLD = '#B76E79';   // Rose Gold: borders

// Tailwind needs literal class strings, so the hex values are written out here.
const BTN_PRIMARY =
  'hp-shine inline-flex items-center gap-2 px-8 py-3.5 rounded-full text-[12px] font-semibold tracking-[2.5px] uppercase transition-all duration-300 bg-[#D96B91] hover:bg-[#C77A91] text-white hover:gap-3 shadow-[0_10px_24px_-10px_rgba(217,107,145,0.7)]';
const BTN_GOLD =
  'hp-shine inline-flex items-center gap-2 px-8 py-3.5 rounded-full text-[12px] font-semibold tracking-[2.5px] uppercase transition-all duration-300 bg-[#D4AF37] hover:bg-[#F5E6A8] text-[#4A211B] hover:gap-3';

const NEW_LIMIT = 8;
const BEST_LIMIT = 5;   // 1 spotlight + 4 ranked
const TOP_LIMIT = 10;

// Product flags behind each section. Adjust these if your Product model uses
// different field names (they match the Best / Top / New tabs in admin).
const NEW_QUERY = { isActive: true, isActiveSeller: true };
const BEST_QUERY = { isActive: true, isBestSeller: true };
const TOP_QUERY = { isActive: true, isTopSeller: true };
const DISCOUNT_LIMIT = 4;
const REELS_LIMIT = 10;
const CATEGORY_LIMIT = 24;

// Small promises shown under the banner: edit to match your store's policies
const PROMISES = [
  { icon: Factory, title: 'Direct from Tiruchendur', text: "From India's capital" },
  { icon: Truck, title: 'Free Shipping', text: 'On orders above ₹999' },
  { icon: ShieldCheck, title: 'Secure Checkout', text: 'Safe & trusted payments' },
  { icon: Sparkles, title: 'Comfort First', text: 'Soft, breathable fabrics and Products' },
];

// All homepage animations. Injected raw (not as a text child) so quotes aren't escaped.
const styles = `
  @keyframes hp-marquee { to { transform: translateX(-50%); } }
  @keyframes hp-float   { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-10px); } }
  @keyframes hp-shine   { from { transform: translateX(-120%) skewX(-20deg); } to { transform: translateX(260%) skewX(-20deg); } }
  @keyframes hp-spin    { to { transform: rotate(360deg); } }

  /* Scroll reveal (see components/Reveal.jsx) */
  .rv { opacity: 0; transform: translateY(28px); transition: opacity .9s ease, transform .9s cubic-bezier(.22,1,.36,1); transition-delay: var(--d, 0ms); }
  .rv.is-visible { opacity: 1; transform: none; }

  /* Light sweep across buttons */
  .hp-shine { position: relative; overflow: hidden; }
  .hp-shine::after {
    content: ''; position: absolute; top: 0; bottom: 0; left: 0; width: 40%;
    background: linear-gradient(90deg, transparent, rgba(255,255,255,.5), transparent);
    transform: translateX(-120%) skewX(-20deg);
  }
  .hp-shine:hover::after { animation: hp-shine .9s ease; }

  /* Cards lift on hover */
  .hp-lift { transition: transform .45s cubic-bezier(.22,1,.36,1), box-shadow .45s ease, border-color .3s ease; }
  .hp-lift:hover { transform: translateY(-6px); box-shadow: 0 22px 44px -22px rgba(112,45,36,.38); }

  /* Category circles: spinning gold ring appears on hover */
  .hp-cat-ring { position: relative; transition: transform .45s cubic-bezier(.22,1,.36,1); }
  .hp-cat-ring::before {
    content: ''; position: absolute; inset: -5px; border-radius: 9999px; opacity: 0; transition: opacity .35s ease;
    background: conic-gradient(${GOLD}, ${ROSE}, ${GOLD_LIGHT}, ${GOLD});
    animation: hp-spin 3s linear infinite;
  }
  .group:hover .hp-cat-ring { transform: translateY(-4px) scale(1.05); }
  .group:hover .hp-cat-ring::before { opacity: 1; }

  /* Promise icons bob gently */
  .hp-float { animation: hp-float 4s ease-in-out infinite; }

  /* Scrolling ribbon of category names */
  .hp-marquee { display: flex; width: max-content; animation: hp-marquee 40s linear infinite; }
  .hp-marquee-wrap:hover .hp-marquee { animation-play-state: paused; }

  /* Story collage: arched frames float at different speeds */
  .hp-arch { border-radius: 999px 999px 18px 18px; }
  .hp-arch-1 { animation: hp-float 6s ease-in-out infinite; }
  .hp-arch-2 { animation: hp-float 7s ease-in-out infinite .8s; }
  .hp-arch-3 { animation: hp-float 6.5s ease-in-out infinite 1.6s; }

  .hp-scroll { scrollbar-width: none; }
  .hp-scroll::-webkit-scrollbar { display: none; }

  /* Bestseller spotlight: slow zoom on the hero photo, shimmering gold text */
  @keyframes hp-kenburns { from { transform: scale(1); } to { transform: scale(1.12); } }
  .hp-kenburns { animation: hp-kenburns 14s ease-in-out infinite alternate; }
  @keyframes hp-goldshift { to { background-position: 200% 0; } }
  .hp-gold-text {
    background: linear-gradient(90deg, ${GOLD}, ${GOLD_LIGHT}, ${GOLD}); background-size: 200% 100%;
    -webkit-background-clip: text; background-clip: text; color: transparent;
    animation: hp-goldshift 4s linear infinite;
  }
  .hp-hero-cta svg { transition: transform .3s ease; }
  .group:hover .hp-hero-cta svg { transform: translateX(5px); }

  /* New arrivals: pulsing "new" dot */
  @keyframes hp-pulse { 0% { box-shadow: 0 0 0 0 rgba(217,107,145,.6); } 70% { box-shadow: 0 0 0 9px rgba(217,107,145,0); } 100% { box-shadow: 0 0 0 0 rgba(217,107,145,0); } }
  .hp-pulse { animation: hp-pulse 2s ease-out infinite; }

  @media (prefers-reduced-motion: reduce) {
    .hp-kenburns, .hp-gold-text, .hp-pulse { animation: none !important; }
    .hp-gold-text { color: ${GOLD}; }
    .rv { opacity: 1; transform: none; transition: none; }
    .hp-marquee, .hp-float, .hp-arch-1, .hp-arch-2, .hp-arch-3, .hp-cat-ring::before, .hp-shine:hover::after { animation: none !important; }
    .hp-lift, .hp-cat-ring { transition: none; }
  }
`;

async function getData() {
  await dbConnect();
  const [banners, newArrivals, bestSellers, topSellers, discountProducts, reviews, combos, categories, reels, settings] = await Promise.all([
    Banner.find({ isActive: true }).sort({ sortOrder: 1 }).lean(),
    Product.find(NEW_QUERY).sort({ createdAt: -1 }).limit(NEW_LIMIT).lean(),
    Product.find(BEST_QUERY).sort({ updatedAt: -1 }).limit(BEST_LIMIT).lean(),
    Product.find(TOP_QUERY).sort({ updatedAt: -1 }).limit(TOP_LIMIT).lean(),
    Product.find({ isActive: true, ...liveDiscountQuery() }).sort({ createdAt: -1 }).limit(DISCOUNT_LIMIT).lean(),
    Review.find({ isApproved: true, isFeatured: true }).populate('product', 'name').limit(10).lean(),
    Combo.find({ isActive: true }).limit(6).lean(),
    Category.find({ isActive: true, parent: null }).sort({ sortOrder: 1, name: 1 }).limit(CATEGORY_LIMIT).lean(),
    Reel.find({ isActive: true }).sort({ createdAt: -1 }).populate('product', 'name slug').limit(REELS_LIMIT).lean(),
    Settings.findOne({ key: 'global' }).select('liveStreams').lean(),
  ]);

  return JSON.parse(
    JSON.stringify({
      banners,
      newArrivals,
      bestSellers,
      topSellers,
      discountProducts,
      reviews,
      combos,
      categories,
      reels,
      liveStreams: settings?.liveStreams || null,
    })
  );
}

// ── Shared section heading: eyebrow, serif title, gold ornament, subtitle ──
function SectionHeading({ eyebrow, title, subtitle, light = false }) {
  return (
    <Reveal className="text-center mb-10 sm:mb-12">
      {eyebrow && (
        <span
          className="inline-block text-[10.5px] sm:text-[11px] font-semibold uppercase tracking-[4px]"
          style={{ color: light ? GOLD_LIGHT : ROSE }}
        >
          {eyebrow}
        </span>
      )}
      <h2
        className={`${display.className} mt-2 text-[32px] sm:text-[44px] leading-[1.1] font-semibold`}
        style={{ color: light ? CARD : MAROON }}
      >
        {title}
      </h2>
      <div className="flex items-center justify-center gap-3 mt-4" aria-hidden="true">
        <span className="h-px w-10" style={{ background: light ? GOLD_LIGHT : ROSE_GOLD }} />
        <span className="w-1.5 h-1.5 rotate-45" style={{ background: GOLD }} />
        <span className="h-px w-10" style={{ background: light ? GOLD_LIGHT : ROSE_GOLD }} />
      </div>
      {subtitle && (
        <p className="mt-4 text-sm sm:text-[15px] font-light max-w-[48ch] mx-auto" style={{ color: light ? BLUSH : INK_FAINT }}>
          {subtitle}
        </p>
      )}
    </Reveal>
  );
}

export default async function HomePage() {
  const {
    banners,
    newArrivals,
    bestSellers,
    topSellers,
    discountProducts,
    reviews,
    combos,
    categories,
    reels,
    liveStreams,
  } = await getData();

  const storyImages = (categories || []).filter((c) => c.image).slice(0, 3);
  const ribbon = (categories || []).map((c) => c.name);
  const whatsappHref = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
    `Hi ${STORE_NAME}, I'd like to know more about bulk / custom orders.`
  )}`;

  return (
    <div className={`overflow-x-hidden ${sans.className}`} style={{ background: PAPER, color: INK }}>
      <style dangerouslySetInnerHTML={{ __html: styles }} />
      {/* Without JavaScript, show everything instead of leaving reveals hidden */}
      <noscript>
        <style>{`.rv{opacity:1!important;transform:none!important}`}</style>
      </noscript>

      {/* 1. Banner */}
      <BannerCarousel banners={banners} />

      {/* 2. Promise strip */}
      {/* <section style={{ background: CARD, borderBottom: `1px solid ${ROSE_GOLD}33` }}>
        <div className="max-w-6xl mx-auto px-4 py-7 grid grid-cols-2 md:grid-cols-4 gap-y-6 gap-x-4">
          {PROMISES.map((p, i) => {
            const Icon = p.icon;
            return (
              <Reveal key={p.title} delay={i * 100} className="flex items-center gap-3 justify-center md:justify-start">
                <span
                  className="hp-float shrink-0 flex items-center justify-center w-11 h-11 rounded-full"
                  style={{ background: BLUSH, color: ROSE, animationDelay: `${i * 0.5}s` }}
                >
                  <Icon size={19} strokeWidth={1.6} />
                </span>
                <span>
                  <span className="block text-[13px] font-semibold" style={{ color: MAROON }}>{p.title}</span>
                  <span className="block text-[11.5px] font-light" style={{ color: INK_FAINT }}>{p.text}</span>
                </span>
              </Reveal>
            );
          })}
        </div>
      </section> */}

      {/* 3. YouTube live (hidden if no links set) */}
      {/* <LiveSection streams={liveStreams} /> */}

      {/* 4. Shop by Category */}
      {categories?.length > 0 && (
        <section className="max-w-6xl mx-auto px-4 pt-16 sm:pt-20 pb-8">
          <SectionHeading eyebrow="Explore" title="Shop by Category" />
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-x-4 gap-y-8 sm:gap-x-6">
            {categories.map((c, i) => (
              <Reveal key={c._id} delay={(i % 6) * 70}>
                <Link href={`/category/${c.slug}`} className="group flex flex-col items-center text-center">
                  <div className="hp-cat-ring w-20 h-20 sm:w-24 sm:h-24 md:w-28 md:h-28 rounded-full">
                    <div
                      className="relative w-full h-full rounded-full overflow-hidden"
                      style={{ border: `3px solid ${CARD}`, background: BLUSH, boxShadow: '0 8px 20px -10px rgba(112,45,36,.35)' }}
                    >
                      {c.image && (
                        <img
                          src={c.image}
                          alt={c.name}
                          loading="lazy"
                          decoding="async"
                          className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
                        />
                      )}
                    </div>
                  </div>
                  <span
                    className="mt-3 text-[12px] sm:text-[13px] font-medium tracking-wide leading-tight line-clamp-2 max-w-[100px] transition-colors group-hover:text-[#D96B91]"
                    style={{ color: INK }}
                  >
                    {c.name}
                  </span>
                </Link>
              </Reveal>
            ))}
          </div>
        </section>
      )}

      {/* 5. Scrolling category ribbon */}
      {ribbon.length > 0 && (
        <div
          className="hp-marquee-wrap overflow-hidden py-4 my-8"
          style={{ background: MAROON, borderTop: `1px solid ${GOLD}`, borderBottom: `1px solid ${GOLD}` }}
          aria-hidden="true"
        >
          <div className="hp-marquee">
            {[0, 1].map((copy) => (
              <div key={copy} className="flex shrink-0">
                {[...ribbon, ...ribbon].map((name, i) => (
                  <span
                    key={`${copy}-${i}`}
                    className={`${display.className} flex items-center gap-6 px-6 text-[22px] sm:text-[26px] italic`}
                    style={{ color: GOLD_LIGHT }}
                  >
                    {name}
                    <span className="not-italic text-[14px]" style={{ color: GOLD }}>✦</span>
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 6. NEW ARRIVALS: staggered zig-zag grid over a giant faint "New" word */}
      {newArrivals?.length > 0 && (
        <section className="relative overflow-hidden pt-14 pb-24" style={{ background: `linear-gradient(180deg, ${PAPER} 0%, ${BLUSH} 100%)` }}>
          <span
            className={`${display.className} pointer-events-none select-none absolute -top-6 left-1/2 -translate-x-1/2 text-[180px] sm:text-[300px] leading-none italic font-semibold`}
            style={{ color: MAROON, opacity: 0.05 }}
            aria-hidden="true"
          >
            New
          </span>

          <div className="relative max-w-6xl mx-auto px-4">
            <SectionHeading
              eyebrow="Just Landed"
              title="New Arrivals"
              subtitle="Fresh styles, straight from Tiruchendur to your wardrobe."
            />

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-4 sm:gap-x-6 gap-y-8">
              {newArrivals.map((p, i) => (
                <Reveal key={p._id} delay={(i % 4) * 110} className="even:mt-10 lg:even:mt-16">
                  <div className="flex items-center gap-2 mb-3 text-[10.5px] font-semibold uppercase tracking-[3px]" style={{ color: ROSE }}>
                    <span className="hp-pulse w-2 h-2 rounded-full" style={{ background: ROSE }} />
                    New in
                  </div>
                  <div className="hp-lift">
                    <ProductCard product={toCardProduct(p)} priority={i < 2} />
                  </div>
                </Reveal>
              ))}
            </div>

            <Reveal className="text-center mt-14">
              <Link href="/products" className={BTN_PRIMARY}>
                Shop all new arrivals <ArrowRight size={14} />
              </Link>
            </Reveal>
          </div>
        </section>
      )}

      {/* 7. BESTSELLERS: one big #1 spotlight + four ranked picks */}
      {bestSellers?.length > 0 && (() => {
        const hero = toCardProduct(bestSellers[0]);
        const heroVariant = hero.variants?.[0];
        const heroImage = heroVariant?.images?.[0] || '/placeholder.png';
        const heroPrice = hero.basePrice || heroVariant?.price || 0;
        const heroHref = hero.href || `/product/${hero.slug}`;
        const rest = bestSellers.slice(1, BEST_LIMIT);

        return (
          <section className="py-20 sm:py-24" style={{ background: CARD }}>
            <div className="max-w-6xl mx-auto px-4">
              <SectionHeading eyebrow="Most Loved" title="Bestsellers" subtitle="The favourites our customers order again and again." />

              <div className={`grid gap-6 lg:gap-8 items-stretch ${rest.length ? 'lg:grid-cols-2' : 'max-w-xl mx-auto'}`}>
                {/* #1 spotlight */}
                <Reveal className="h-full">
                  <Link
                    href={heroHref}
                    prefetch={false}
                    className="group relative block h-full min-h-[460px] sm:min-h-[580px] overflow-hidden rounded-3xl"
                    style={{ background: BLUSH, boxShadow: '0 30px 60px -30px rgba(112,45,36,.55)' }}
                  >
                    <img
                      src={heroImage}
                      alt={hero.name}
                      className="hp-kenburns absolute inset-0 w-full h-full object-cover"
                    />
                    <div
                      className="absolute inset-0"
                      style={{ background: 'linear-gradient(180deg, rgba(74,33,27,0) 40%, rgba(74,33,27,.85) 100%)' }}
                    />

                    <span
                      className="absolute top-5 left-5 flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[11px] font-semibold uppercase tracking-[2px]"
                      style={{ background: 'rgba(74,33,27,.7)', border: `1px solid ${GOLD}`, backdropFilter: 'blur(6px)' }}
                    >
                      <Crown size={13} style={{ color: GOLD }} />
                      <span className="hp-gold-text">No.1 Bestseller</span>
                    </span>

                    <div className="absolute inset-x-0 bottom-0 p-6 sm:p-8">
                      <h3 className={`${display.className} text-[30px] sm:text-[40px] leading-[1.05] font-semibold text-white line-clamp-2`}>
                        {hero.name}
                      </h3>
                      <div className="mt-3 flex items-center justify-between gap-4 flex-wrap">
                        <span className="text-[22px] font-semibold" style={{ color: GOLD_LIGHT }}>
                          {formatINR(heroPrice)}
                        </span>
                        <span
                          className="hp-hero-cta inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-[11.5px] font-semibold uppercase tracking-[2px] transition-colors group-hover:bg-[#D4AF37]"
                          style={{ background: CARD, color: MAROON }}
                        >
                          Shop now <ArrowRight size={14} />
                        </span>
                      </div>
                    </div>
                  </Link>
                </Reveal>

                {/* Ranked 02-05 */}
                {rest.length > 0 && (
                  <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:gap-x-6">
                    {rest.map((p, i) => (
                      <Reveal key={p._id} delay={150 + i * 110}>
                        <div className="flex items-center gap-3 mb-2">
                          <span className={`${display.className} hp-gold-text text-[30px] font-bold leading-none`}>
                            {String(i + 2).padStart(2, '0')}
                          </span>
                          <span className="h-px flex-1" style={{ background: `linear-gradient(90deg, ${GOLD}, transparent)` }} />
                        </div>
                        <div className="hp-lift">
                          <ProductCard product={toCardProduct(p)} />
                        </div>
                      </Reveal>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </section>
        );
      })()}

      {/* 8. Our story */}
      {/* <section style={{ background: `linear-gradient(180deg, ${CARD} 0%, ${BLUSH} 100%)` }}>
        <div
          className={`max-w-6xl mx-auto px-4 py-20 sm:py-24 grid gap-12 items-center ${
            storyImages.length ? 'md:grid-cols-2' : ''
          }`}
        >
          <Reveal className={storyImages.length ? 'text-center md:text-left' : 'text-center max-w-2xl mx-auto'}>
            <span className="text-[11px] font-semibold uppercase tracking-[4px]" style={{ color: ROSE }}>
              Our Story
            </span>
            <h2
              className={`${display.className} mt-3 text-[34px] sm:text-[46px] leading-[1.08] font-semibold`}
              style={{ color: MAROON }}
            >
              Crafted for the Trendsetters of Today
            </h2>
            <p className="mt-6 text-[14px] sm:text-[15.5px] leading-[1.9] font-light" style={{ color: INK_FAINT }}>
              Experience the perfect blend of comfort, quality and timeless fashion. Sourced directly from
              India&rsquo;s textile capital, our collections offer high-end craftsmanship at prices that fit
              your daily lifestyle.
            </p>
            <p className={`${display.className} mt-5 text-[22px] italic`} style={{ color: ROSE }}>
              Wrap yourself in beauty every time you step out.
            </p>
            <Link href="/products" className={`${BTN_PRIMARY} mt-8`}>
              Discover more <ArrowRight size={14} />
            </Link>
          </Reveal>

          {storyImages.length > 0 && (
            <Reveal delay={150} className="flex items-end justify-center gap-3 sm:gap-5">
              {storyImages.map((c, i) => (
                <Link
                  key={c._id}
                  href={`/category/${c.slug}`}
                  className={`hp-arch hp-arch-${i + 1} group relative block overflow-hidden ${
                    i === 1 ? 'w-[36%] aspect-[3/5]' : 'w-[28%] aspect-[3/4.4]'
                  }`}
                  style={{ border: `3px solid ${CARD}`, boxShadow: '0 24px 50px -24px rgba(112,45,36,.5)' }}
                >
                  <img
                    src={c.image}
                    alt={c.name}
                    loading="lazy"
                    decoding="async"
                    className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
                  />
                  <span
                    className="absolute inset-x-0 bottom-0 pt-10 pb-3 text-center text-[11px] font-semibold uppercase tracking-[2px] text-white"
                    style={{ background: 'linear-gradient(transparent, rgba(74,33,27,.75))' }}
                  >
                    {c.name}
                  </span>
                </Link>
              ))}
            </Reveal>
          )}
        </div>
      </section> */}

      {/* 9. TOP SELLERS: maroon carousel with arrows, rank badges and progress bar */}
      <TopSellers products={(topSellers || []).map((p) => toCardProduct(p))} />

      {/* 10. Discount offers (hidden when none are live) */}
      {/* {discountProducts?.length > 0 && (
        <section className="max-w-6xl mx-auto px-4 py-20">
          <SectionHeading eyebrow="Limited Time" title="Discount Offers" subtitle="Grab these deals before they're gone." />
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-4 gap-y-8 sm:gap-x-6">
            {discountProducts.map((p, i) => (
              <Reveal key={p._id} delay={(i % 4) * 90}>
                <div className="hp-lift">
                  <ProductCard product={toCardProduct(p, { discount: true })} />
                </div>
              </Reveal>
            ))}
          </div>
          <Reveal className="text-center mt-12">
            <Link href="/discounts" className={BTN_PRIMARY}>
              View all offers <ArrowRight size={14} />
            </Link>
          </Reveal>
        </section>
      )} */}

      {/* 11. Combo offers */}
      {/* {combos?.length > 0 && (
        <section className="py-20" style={{ background: CARD }}>
          <div className="max-w-6xl mx-auto px-4">
            <SectionHeading eyebrow="Save More" title="Combo Offers" subtitle="Buy together, save together." />

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 sm:gap-6">
              {combos.map((c, i) => {
                const isColorPack = c.type === 'color-pack';
                const cheapestPack =
                  isColorPack && c.packOptions?.length
                    ? c.packOptions.reduce((min, p) => (p.price < min.price ? p : min), c.packOptions[0])
                    : null;
                const cover = c.images?.[0] || c.image;
                const displayPrice = isColorPack ? cheapestPack?.price ?? 0 : c.comboPrice;
                const displayOriginal = isColorPack ? cheapestPack?.originalPrice ?? 0 : c.originalPrice;
                const savings = displayOriginal > displayPrice ? displayOriginal - displayPrice : 0;
                const pct = displayOriginal > 0 ? Math.round((savings / displayOriginal) * 100) : 0;

                return (
                  <Reveal key={c._id} delay={(i % 3) * 100}>
                    <Link
                      href={`/combo/${c.slug}`}
                      className="hp-lift group relative block overflow-hidden rounded-2xl hover:border-[#D96B91]"
                      style={{ background: PAPER, border: `1px solid ${ROSE_GOLD}40` }}
                    >
                      <div className="relative w-full aspect-square overflow-hidden" style={{ background: BLUSH }}>
                        {cover && (
                          <img
                            src={cover}
                            alt={c.name}
                            loading="lazy"
                            decoding="async"
                            className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
                          />
                        )}
                        {pct > 0 && (
                          <div
                            className="absolute top-3 left-3 text-[10.5px] font-semibold px-2.5 py-1 rounded-full flex items-center gap-1"
                            style={{ color: INK, background: GOLD }}
                          >
                            <Tag size={10} /> {pct}% off
                          </div>
                        )}
                        {isColorPack && (
                          <div
                            className="absolute top-3 right-3 text-[10.5px] font-medium px-2.5 py-1 rounded-full"
                            style={{ background: ROSE, color: CARD }}
                          >
                            Color Pack
                          </div>
                        )}
                        
                        <div
                          className="absolute inset-x-3 bottom-3 py-2 rounded-full text-center text-[11px] font-semibold uppercase tracking-[2px] translate-y-[150%] group-hover:translate-y-0 transition-transform duration-500"
                          style={{ background: 'rgba(255,255,255,.92)', color: MAROON }}
                        >
                          View combo
                        </div>
                      </div>

                      <div className="p-4">
                        <p className={`${display.className} text-[19px] font-semibold leading-tight line-clamp-1`} style={{ color: MAROON }}>
                          {c.name}
                        </p>
                        <div className="flex items-baseline gap-2 mt-1.5">
                          <span className="font-semibold text-[15px]" style={{ color: ROSE }}>
                            {isColorPack && 'From '}
                            {formatINR(displayPrice)}
                          </span>
                          {savings > 0 && (
                            <span className="text-[12px] line-through font-light" style={{ color: INK_FAINT }}>
                              {formatINR(displayOriginal)}
                            </span>
                          )}
                        </div>
                        {savings > 0 && (
                          <p
                            className="inline-block text-[10.5px] font-semibold mt-2 px-2 py-0.5 rounded tracking-wide uppercase"
                            style={{ color: MAROON, background: GOLD_LIGHT }}
                          >
                            Save {formatINR(savings)}
                          </p>
                        )}
                      </div>
                    </Link>
                  </Reveal>
                );
              })}
            </div>

            <Reveal className="text-center mt-12">
              <Link href="/combo" className={BTN_PRIMARY}>
                View all combos <ArrowRight size={14} />
              </Link>
            </Reveal>
          </div>
        </section>
      )} */}

      {/* 12. Customer love (featured reviews) */}
      {/* {reviews?.length > 0 && (
        <section className="py-20" style={{ background: PAPER }}>
          <div className="max-w-6xl mx-auto px-4">
            <SectionHeading eyebrow="Testimonials" title="Loved by Our Customers" />
            <div className="hp-scroll flex md:grid md:grid-cols-3 gap-5 overflow-x-auto snap-x snap-mandatory pb-2 -mx-4 px-4 md:mx-0 md:px-0">
              {reviews.slice(0, 6).map((r, i) => {
                const name = r.name || r.customerName || r.userName || 'Happy customer';
                const text = r.comment || r.text || r.review || r.message || '';
                const rating = Math.max(0, Math.min(5, Math.round(r.rating || 5)));
                return (
                  <Reveal
                    key={r._id || i}
                    delay={(i % 3) * 110}
                    className="snap-start shrink-0 w-[82%] sm:w-[60%] md:w-auto"
                  >
                    <div
                      className="hp-lift relative h-full rounded-2xl p-6 pt-8"
                      style={{ background: CARD, border: `1px solid ${ROSE_GOLD}30` }}
                    >
                    <Quote size={34} className="absolute top-4 right-5" style={{ color: BLUSH }} fill={BLUSH} />
                    <div className="flex gap-0.5" aria-label={`${rating} out of 5 stars`}>
                      {Array.from({ length: 5 }).map((_, s) => (
                        <Star key={s} size={14} style={{ color: GOLD }} fill={s < rating ? GOLD : 'none'} />
                      ))}
                    </div>
                    {text && (
                      <p className="mt-4 text-[14px] leading-[1.8] font-light line-clamp-5" style={{ color: INK }}>
                        &ldquo;{text}&rdquo;
                      </p>
                    )}
                    <div className="mt-5 flex items-center gap-3">
                      <span
                        className={`${display.className} flex items-center justify-center w-10 h-10 rounded-full text-[18px] font-semibold`}
                        style={{ background: BLUSH, color: MAROON }}
                      >
                        {name.charAt(0).toUpperCase()}
                      </span>
                      <span>
                        <span className="block text-[13px] font-semibold" style={{ color: MAROON }}>{name}</span>
                        {r.product?.name && (
                          <span className="block text-[11.5px] font-light" style={{ color: INK_FAINT }}>
                            Bought {r.product.name}
                          </span>
                        )}
                      </span>
                    </div>
                    </div>
                  </Reveal>
                );
              })}
            </div>
          </div>
        </section>
      )} */}

      {/* 13. WhatsApp call to action */}
      {/* <section className="px-4 pb-20 pt-4">
        <Reveal
          className="relative max-w-5xl mx-auto overflow-hidden rounded-3xl px-6 py-14 sm:px-14 text-center"
          style={{ background: `linear-gradient(135deg, ${MAROON} 0%, #9C3F55 55%, ${ROSE} 100%)` }}
        >
         
          <span className="hp-float absolute -top-16 -left-16 w-56 h-56 rounded-full opacity-25" style={{ background: GOLD }} aria-hidden="true" />
          <span className="hp-float absolute -bottom-20 -right-10 w-64 h-64 rounded-full opacity-20" style={{ background: BLUSH, animationDelay: '1.5s' }} aria-hidden="true" />

          <div className="relative">
            <span className="text-[11px] font-semibold uppercase tracking-[4px]" style={{ color: GOLD_LIGHT }}>
              Bulk &amp; Custom Orders
            </span>
            <h2 className={`${display.className} mt-3 text-[32px] sm:text-[44px] leading-[1.1] font-semibold text-white`}>
              Shopping for a shop, event or family?
            </h2>
            <p className="mt-4 text-sm sm:text-[15px] font-light max-w-[46ch] mx-auto" style={{ color: BLUSH }}>
              Chat with us on WhatsApp for bulk pricing, custom sizes and quick answers.
            </p>
            <a href={whatsappHref} target="_blank" rel="noopener noreferrer" className={`${BTN_GOLD} mt-8`}>
              <MessageCircle size={16} /> Chat on WhatsApp
            </a>
          </div>
        </Reveal>
      </section> */}

      {/* 14. VIEW ALL PRODUCTS: closing call to action before the footer */}
      <section className="relative overflow-hidden px-4 pt-20 pb-24 sm:pt-24 sm:pb-28" style={{ background: `linear-gradient(180deg, ${PAPER} 0%, ${BLUSH} 100%)` }}>
        {/* soft floating glows */}
        <span className="hp-float pointer-events-none absolute -top-24 -left-20 w-72 h-72 rounded-full blur-3xl opacity-40" style={{ background: CARD }} aria-hidden="true" />
        <span className="hp-float pointer-events-none absolute -bottom-24 -right-16 w-80 h-80 rounded-full blur-3xl opacity-30" style={{ background: GOLD_LIGHT, animationDelay: '1.5s' }} aria-hidden="true" />

        <Reveal className="relative max-w-3xl mx-auto text-center">
          <span className="text-[11px] font-semibold uppercase tracking-[4px]" style={{ color: ROSE }}>
            Can&rsquo;t decide?
          </span>
          <h2 className={`${display.className} mt-3 text-[36px] sm:text-[52px] leading-[1.05] font-semibold`} style={{ color: MAROON }}>
            Explore the <span className="italic" style={{ color: ROSE }}>full</span> collection
          </h2>
          <div className="flex items-center justify-center gap-3 mt-5" aria-hidden="true">
            <span className="h-px w-12" style={{ background: ROSE_GOLD }} />
            <span className="w-1.5 h-1.5 rotate-45" style={{ background: GOLD }} />
            <span className="h-px w-12" style={{ background: ROSE_GOLD }} />
          </div>
          <p className="mt-5 text-sm sm:text-[15px] font-light max-w-[44ch] mx-auto" style={{ color: INK_FAINT }}>
            Browse every piece we offer in one place, and find the one that feels just right.
          </p>

          {/* Quick category chips */}
          {categories?.length > 0 && (
            <div className="mt-8 flex flex-wrap justify-center gap-2.5">
              {categories.slice(0, 8).map((c) => (
                <Link
                  key={c._id}
                  href={`/category/${c.slug}`}
                  className="px-4 py-2 rounded-full text-[12.5px] font-medium transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#D96B91] hover:text-white hover:border-[#D96B91]"
                  style={{ background: CARD, color: INK, border: `1px solid ${ROSE_GOLD}40` }}
                >
                  {c.name}
                </Link>
              ))}
            </div>
          )}

          <Link href="/products" className={`${BTN_PRIMARY} mt-10 !px-10 !py-4 !text-[13px]`}>
            View all products <ArrowRight size={16} />
          </Link>
        </Reveal>
      </section>

      {/* Turn these back on when you want them */}
      {/* <ReviewSection reviews={reviews} /> */}
      {/* <ReelsSection reels={reels} /> */}
    </div>
  );
}