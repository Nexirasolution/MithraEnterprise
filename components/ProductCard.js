'use client';

import { memo, useCallback, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import Image from 'next/image';
import { Cormorant_Garamond, Jost } from 'next/font/google';
import { Heart, Bell, ArrowUpRight } from 'lucide-react';
import { formatINR } from '@/lib/utils';
import { getVariantTotalStock } from '@/lib/stock';
import { useWishlist } from '@/components/WhishlistContext'; // adjust path as needed

// Loaded only when a customer actually taps "Notify me" (keeps the grid light)
const NotifyMeModal = dynamic(() => import('@/components/Notifymemodal'), { ssr: false });

// Same fonts as the Navbar and homepage
const display = Cormorant_Garamond({ subsets: ['latin'], weight: ['600', '700'], display: 'swap' });
const sans = Jost({ subsets: ['latin'], weight: ['400', '500', '600'], display: 'swap' });

// Rose pink / champagne gold / soft pink tokens (same as Navbar).
const ROSE = '#D96B91';        // rose pink: accents, wishlisted heart
const GOLD = '#D4AF37';        // champagne gold: discount badge
const LIGHT_GOLD = '#F5E6A8';  // light gold: "save" highlight
const MAROON = '#702D24';      // deep maroon: price
const INK = '#4A211B';         // dark brown: text
const INK_FAINT = '#8A5E57';   // muted brown: secondary text
const WASH = '#F8DDE6';        // blush pink: image placeholder
const ROSE_GOLD = '#B76E79';   // rose gold: border
const WHITE = '#FFFFFF';

const pillClass =
  'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-semibold uppercase tracking-[1.5px] shadow-sm';

function ProductCard({ product, priority = false }) {
  // Show the first variant that has stock. Only when every variant is sold out
  // does this fall back to the first one, and the card then shows "Sold out".
  const variant =
    product.variants?.find((v) => getVariantTotalStock(v) > 0) || product.variants?.[0];
  const image = variant?.images?.[0] || '/placeholder.png';
  const hoverImage = variant?.images?.[1]; // shown on hover when the product has a second photo
  const optionCount = product.variants?.length || 0;

  // Discount section: toCardProduct(p, { discount: true }) adds `discountPrice`
  // and an `href` ending in ?src=discount. Every other page leaves both empty,
  // so the card shows the original price there.
  const regularPrice = product.basePrice || variant?.price || 0;
  const isDiscount = product.discountPrice != null && product.discountPrice < regularPrice;
  const price = isDiscount ? product.discountPrice : regularPrice;
  const compareAt = isDiscount ? regularPrice : (variant?.compareAtPrice || 0);
  const hasOffer = compareAt > price;
  const discountPct = hasOffer ? Math.round(((compareAt - price) / compareAt) * 100) : 0;

  const productHref = product.href || `/product/${product.slug}`;

  const totalStock = getVariantTotalStock(variant);
  const outOfStock = totalStock <= 0;
  const lowStock = !outOfStock && totalStock <= 5;

  const wishId = product.id ?? product._id ?? product.slug;
  const { isWishlisted, addToWishlist, removeFromWishlist } = useWishlist();
  const wishlisted = isWishlisted(wishId);

  const [notifyOpen, setNotifyOpen] = useState(false);
  const heartRef = useRef(null);

  const handleWishlistClick = useCallback(
    (e) => {
      e.preventDefault();
      e.stopPropagation();
      // add/remove (instead of toggle) so the wishlist toast shows
      if (wishlisted) removeFromWishlist(wishId);
      else addToWishlist(wishId);

      // Heart "pop" (Web Animations API, so no extra CSS is needed)
      const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      if (!reduce && heartRef.current?.animate) {
        heartRef.current.animate(
          [
            { transform: 'scale(1)' },
            { transform: 'scale(1.45)' },
            { transform: 'scale(0.9)' },
            { transform: 'scale(1)' },
          ],
          { duration: 450, easing: 'cubic-bezier(.34,1.56,.64,1)' }
        );
      }
    },
    [wishlisted, wishId, addToWishlist, removeFromWishlist]
  );

  return (
    <div
      className={`group relative h-full flex flex-col rounded-[22px] p-2 transition-all duration-500 hover:border-[#D96B91]/60 hover:shadow-[0_22px_44px_-22px_rgba(112,45,36,0.45)] ${sans.className}`}
      style={{ background: WHITE, border: `1px solid ${ROSE_GOLD}2E` }}
    >
      {/* Wishlist */}
      <button
        type="button"
        onClick={handleWishlistClick}
        aria-label={wishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
        aria-pressed={wishlisted}
        className="absolute top-4 right-4 z-20 flex items-center justify-center w-9 h-9 rounded-full shadow-sm backdrop-blur-sm transition-all duration-300 hover:scale-110 active:scale-90"
        style={{ background: wishlisted ? WHITE : 'rgba(255,255,255,0.85)' }}
      >
        <Heart
          ref={heartRef}
          className="w-[17px] h-[17px] transition-colors duration-300"
          strokeWidth={1.8}
          style={{ color: wishlisted ? ROSE : INK }}
          fill={wishlisted ? ROSE : 'none'}
        />
      </button>

      <Link href={productHref} prefetch={false} className="flex flex-col flex-1">
        {/* ── Image ── */}
        <div className="relative aspect-[3/4] overflow-hidden rounded-2xl" style={{ background: WASH }}>
          <Image
            src={image}
            alt={product.name}
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
            quality={75}
            priority={priority}
            className={`object-cover transition-all duration-700 ease-out group-hover:scale-[1.06] motion-reduce:transition-none motion-reduce:group-hover:scale-100 ${
              outOfStock ? 'grayscale opacity-60' : ''
            } ${hoverImage && !outOfStock ? 'md:group-hover:opacity-0' : ''}`}
          />

          {/* Second photo fades in on hover (desktop) */}
          {hoverImage && !outOfStock && (
            <Image
              src={hoverImage}
              alt=""
              aria-hidden="true"
              fill
              sizes="(max-width: 1024px) 33vw, 25vw"
              quality={70}
              className="hidden md:block object-cover opacity-0 scale-[1.06] transition-all duration-700 ease-out group-hover:opacity-100 group-hover:scale-100 motion-reduce:transition-none"
            />
          )}

          {/* Light sweep on hover */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 w-1/2 -translate-x-[150%] skew-x-[-20deg] transition-transform duration-1000 ease-out group-hover:translate-x-[300%] motion-reduce:hidden"
            style={{ background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.35), transparent)' }}
          />

          {/* Top-left: short discount badge (leaves room for the heart on the right) */}
          {hasOffer && !outOfStock && (
            <span
              className="absolute top-2.5 left-2.5 z-10 px-2.5 py-1 rounded-full text-[10.5px] font-bold tracking-wide shadow-sm"
              style={{ background: GOLD, color: INK }}
            >
              {discountPct}% OFF
            </span>
          )}

          {/* Bottom-left: stock / offer status, away from the heart */}
          {!outOfStock && (lowStock || isDiscount) && (
            <div className="absolute bottom-2.5 left-2.5 right-2.5 z-10 flex">
              {lowStock ? (
                <span className={pillClass} style={{ color: WHITE, background: ROSE }}>
                  <span className="relative flex w-1.5 h-1.5 shrink-0">
                    <span className="absolute inset-0 rounded-full bg-white opacity-75 animate-ping motion-reduce:animate-none" />
                    <span className="relative w-1.5 h-1.5 rounded-full bg-white" />
                  </span>
                  <span className="whitespace-nowrap">
                    <span className="hidden sm:inline">Only </span>
                    {totalStock} left
                  </span>
                </span>
              ) : (
                <span className={pillClass} style={{ color: WHITE, background: MAROON }}>
                  Limited offer
                </span>
              )}
            </div>
          )}

          {/* Sold out band */}
          {outOfStock && (
            <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 z-10 py-2.5 text-center backdrop-blur-sm" style={{ background: 'rgba(255,255,255,0.75)' }}>
              <span className="text-[11px] font-semibold uppercase tracking-[3px]" style={{ color: MAROON }}>
                Sold out
              </span>
            </div>
          )}
        </div>

        {/* ── Details ── */}
        <div className="flex flex-col flex-1 px-1.5 pt-3 pb-1.5">
          <h3
            className="text-[13.5px] sm:text-[14.5px] font-medium leading-snug line-clamp-2 min-h-[2.5rem] transition-colors duration-300 group-hover:text-[#D96B91]"
            style={{ color: INK }}
          >
            {product.name}
          </h3>

          {optionCount > 1 && (
            <p className="mt-1 text-[11px] uppercase tracking-[1.5px]" style={{ color: INK_FAINT }}>
              {optionCount} options
            </p>
          )}

          <div className="mt-auto pt-2.5 flex items-end justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-baseline gap-2 flex-wrap">
                <span className={`${display.className} text-[22px] sm:text-[25px] font-bold leading-none`} style={{ color: MAROON }}>
                  {formatINR(price)}
                </span>
                {hasOffer && (
                  <span className="text-[12px] sm:text-[13px] line-through font-light" style={{ color: INK_FAINT }}>
                    {formatINR(compareAt)}
                  </span>
                )}
              </div>
              {hasOffer && (
                <span
                  className="inline-block mt-1.5 px-2 py-0.5 rounded-full text-[10.5px] font-semibold"
                  style={{ background: LIGHT_GOLD, color: MAROON }}
                >
                  Save {formatINR(compareAt - price)}
                </span>
              )}
            </div>

            {/* Round arrow: fills rose and straightens on hover */}
            <span
              aria-hidden="true"
              className="shrink-0 flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-full border transition-all duration-300 border-[#D96B91] text-[#D96B91] group-hover:bg-[#D96B91] group-hover:text-white group-hover:rotate-45 motion-reduce:transition-none"
            >
              <ArrowUpRight className="w-4 h-4" strokeWidth={1.8} />
            </span>
          </div>
        </div>
      </Link>

      {/* Notify button: outside the Link so tapping it never navigates */}
      {/* {outOfStock && (
        <>
          <button
            type="button"
            onClick={() => setNotifyOpen(true)}
            className="mx-1.5 mb-1.5 mt-1 flex items-center justify-center gap-2 py-2.5 rounded-full text-sm font-semibold transition-all active:scale-95 hover:bg-[#C77A91]"
            style={{ background: ROSE, color: WHITE }}
          >
            <Bell className="w-4 h-4" strokeWidth={2} />
            Notify me
          </button>
          {notifyOpen && <NotifyMeModal product={product} onClose={() => setNotifyOpen(false)} />}
        </>
      )} */}
    </div>
  );
}

export default memo(ProductCard);
