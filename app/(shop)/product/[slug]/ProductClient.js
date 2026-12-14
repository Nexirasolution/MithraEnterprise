'use client';

import { useEffect, useMemo, useState, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import dynamic from 'next/dynamic';
import { Star, ShoppingBag, Zap, Heart, Share2, ChevronLeft, ChevronRight, ZoomIn } from 'lucide-react';
import { formatINR } from '@/lib/utils';
import { getSizeStock, getCombinedStock, getVariantTotalStock } from '@/lib/stock';
import { applyDiscount, isDiscountLive } from '@/lib/discount';
import { NO_SIZE, isNoSizeProduct } from '@/lib/noSize';
import { useCart } from '@/components/CartContext';
import { useWishlist } from '@/components/WhishlistContext';
import ColorSizeSelector from '@/components/ColorSizeSelector';
import CustomOptionsSelector from '@/components/CustomOptionsSelector';
import ProductCard from '@/components/ProductCard';
import { display, body } from '@/lib/fonts';
import toast from 'react-hot-toast';

// Only loaded when the user actually opens them
const SizeChartModal = dynamic(() => import('@/components/SizeChartModal'), { ssr: false });
const Lightbox = dynamic(() => import('@/components/Lightbox'), { ssr: false });
const ImageZoomModal = dynamic(() => import('@/components/ImageZoomModal'), { ssr: false });

// Store: crafts, accessories, handbags and gifts.
// NOTE: field keys (fabric, pantOptions, shawlOptions, sizeChart) are kept as-is so the
// database, API, cart and orders keep working. Only the labels shown to customers changed:
//   fabric       -> Material
//   pantOptions  -> Gift Packaging
//   shawlOptions -> Extra Accessory
//   sizeChart    -> Size Guide / Dimensions

// Design tokens: rose pink / champagne gold / maroon (keep in sync with the homepage)
const INK = '#4A211B';                     // Dark Brown: primary text
const INK_SOFT = '#8A5F58';                // muted brown: secondary text
const ROSE = '#D96B91';                    // Rose Pink: primary (heart, dots, rings, Buy Now)
const BLUSH = '#F8DDE6';                   // Blush Pink: image placeholder, badges
const LINE = 'rgba(183, 110, 121, 0.35)';  // Rose Gold at 35%: borders / dividers
const PAPER = '#FDF2F5';                   // Soft Pink: page background
const CARD = '#FFFFFF';                    // Pure White: outline button fill
const NEUTRAL = '#B99A96';                 // strike-through prices, quiet text
const MAROON = '#702D24';                  // Deep Maroon: headings, labels, discount, outline buttons
const GOLD = '#D4AF37';                    // Champagne Gold: stars
const GOLD_DARK = '#8A6D12';               // darker gold for readable warning text
const OVERLAY = 'rgba(255,255,255,0.92)';  // white chips over the product image

// Gallery auto-advance. Off by default: with autoplay every visitor downloads
// every product image one after another (more data, more image transformations)
// even if they never look at them. Set to true to turn it back on.
const AUTOPLAY_ENABLED = false;
const AUTOPLAY_MS = 4000;

export default function ProductClient({ data }) {
  const router = useRouter();
  const { addItem } = useCart();
  const { isWishlisted, toggleWishlist } = useWishlist();
  const { product, reviews, related } = data;

  // Category without sizes (most bags, crafts and gifts): the customer never picks a size.
  // The hidden "One Size" entry is auto-selected so stock / cart / checkout work as usual.
  const noSize = product.category?.hasSizes === false || isNoSizeProduct(product);

  // Start on the first variant that has stock; if all are sold out, use the first one
  const [activeVariant, setActiveVariant] = useState(
    () => product.variants?.find((v) => getVariantTotalStock(v) > 0) ?? product.variants?.[0] ?? null
  );
  const [activeImage, setActiveImage] = useState(0);
  const [activeSize, setActiveSize] = useState(noSize ? NO_SIZE : '');
  // Admin-defined option groups: { [groupName]: choiceLabel }
  // (e.g. Name Engraving, Strap Colour, Gift Wrap)
  const [customPicks, setCustomPicks] = useState({});
  // Gift Packaging (stored as pantOptions) and Extra Accessory (stored as shawlOptions)
  const [activePantId, setActivePantId] = useState('');
  const [activeShawlId, setActiveShawlId] = useState('');
  const [qty, setQty] = useState(1);
  const [mounted, setMounted] = useState(false);
  const [lightboxImg, setLightboxImg] = useState(null);
  const [sizeChartOpen, setSizeChartOpen] = useState(false);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [paused, setPaused] = useState(false);
  // true when the customer opened this page from the Discounts section (?src=discount).
  // Read from the URL in the browser so the product page itself stays cacheable.
  const [fromDiscount, setFromDiscount] = useState(false);

  // Customers only see colours that have stock (all of them if the whole product is sold out)
  const inStockVariants = (product.variants || []).filter((v) => getVariantTotalStock(v) > 0);
  const visibleVariants = inStockVariants.length ? inStockVariants : product.variants;

  // Same id the product cards use, so the heart state matches everywhere
  const wished = isWishlisted(product._id);

  useEffect(() => {
    setMounted(true);
    const params = new URLSearchParams(window.location.search);
    setFromDiscount(params.get('src') === 'discount');

    // Open the variant whose card was clicked (?variant=<id>)
    // A link to a sold-out variant is ignored: the in-stock default stays
    const picked = product.variants?.find(
      (v) => String(v._id) === params.get('variant') && getVariantTotalStock(v) > 0
    );
    if (picked) {
      setActiveVariant(picked);
      setActiveImage(0);
    }
  }, [product.variants]);

  // Offer price only when they came from the Discounts section AND the discount is still live.
  // Everywhere else the original price is used.
  const useDiscount = fromDiscount && isDiscountLive(product);
  const priceSource = useDiscount ? 'discount' : 'regular';

  const images = activeVariant?.images || [];
  // Per-size pricing: a size may have its own price, otherwise the variant price applies.
  const variantPrice = activeVariant?.price || 0;
  const sizeEffectivePrice = (s) => (Number(s?.price) > 0 ? Number(s.price) : variantPrice);
  const selectedSizeObj = activeVariant?.sizes?.find((s) => s.size === activeSize);
  const sizePrices = (activeVariant?.sizes || []).map(sizeEffectivePrice);
  const pricesVary = sizePrices.some((p) => p !== sizePrices[0]);
  // Before a size is picked, show the lowest price with a "From" label
  const showFrom = !selectedSizeObj && pricesVary;
  const regularBasePrice = selectedSizeObj
    ? sizeEffectivePrice(selectedSizeObj)
    : pricesVary ? Math.min(...sizePrices) : variantPrice;
  const currentBasePrice = useDiscount ? applyDiscount(regularBasePrice, product.discount) : regularBasePrice;
  // With the offer on, the struck-through price is the original price.
  const compareBase = useDiscount
    ? (regularBasePrice > currentBasePrice ? regularBasePrice : 0)
    : (activeVariant?.compareAtPrice > currentBasePrice ? activeVariant.compareAtPrice : 0);
  const discount = compareBase ? Math.round(((compareBase - currentBasePrice) / compareBase) * 100) : 0;

  // Size guide / dimensions: the product's own images win; otherwise fall back to the category's.
  // Shown for no-size products too (bags and gifts still need dimensions).
  const sizeChartImages = product.sizeChart?.length
    ? product.sizeChart
    : (product.category?.sizeChart || []);

  const selectedSizeStock = getSizeStock(activeVariant, activeSize);
  const sizeOutOfStock = !!activeSize && selectedSizeStock <= 0;
  // Sold out applies to the SELECTED variant (or size) only, never the whole product
  const soldOut = getVariantTotalStock(activeVariant) <= 0 || sizeOutOfStock;

  const selectedPant = useMemo(
    () => product.pantOptions?.find((p) => p._id === activePantId) || null,
    [product.pantOptions, activePantId]
  );
  const selectedShawl = useMemo(
    () => product.shawlOptions?.find((s) => s._id === activeShawlId) || null,
    [product.shawlOptions, activeShawlId]
  );

  // Admin-defined option groups: the selected choice's extra price is added on top.
  const optionGroups = useMemo(() => product.optionGroups || [], [product.optionGroups]);
  const customSelections = useMemo(
    () =>
      optionGroups
        .map((g) => {
          const c = g.choices?.find((c) => c.label === customPicks[g.name]);
          return c ? { group: g.name, choice: c.label, price: Number(c.price) || 0 } : null;
        })
        .filter(Boolean),
    [optionGroups, customPicks]
  );
  const customExtra = customSelections.reduce((sum, s) => sum + s.price, 0);

  // Gift packaging, extra accessories and custom options are never discounted: added at full price.
  const addonTotal = (selectedPant?.price || 0) + (selectedShawl?.price || 0) + customExtra;
  const unitPrice = currentBasePrice + addonTotal;
  const unitCompareAtPrice = compareBase ? compareBase + addonTotal : 0;

  const computeStock = useCallback(
    (variant, size, pantId, shawlId) =>
      getCombinedStock(variant, size, {
        pantOptions: product.pantOptions,
        pantOptionId: pantId,
        shawlOptions: product.shawlOptions,
        shawlOptionId: shawlId,
      }),
    [product.pantOptions, product.shawlOptions]
  );

  // Computed once per relevant change instead of ~5x per render
  const stock = useMemo(
    () => computeStock(activeVariant, activeSize, activePantId, activeShawlId),
    [computeStock, activeVariant, activeSize, activePantId, activeShawlId]
  );
  const finiteStock = stock !== Infinity;
  const plusDisabled = !!activeSize && finiteStock && qty >= stock;
  const lowStockLeft = !!activeSize && finiteStock && stock > 0 && stock <= 5 ? stock : null;

  const prevImage = () => setActiveImage((i) => (i === 0 ? images.length - 1 : i - 1));
  const nextImage = () => setActiveImage((i) => (i === images.length - 1 ? 0 : i + 1));

  // ── Auto carousel (see AUTOPLAY_ENABLED above) ──
  // Pauses while the user hovers, touches, or has a modal open, and is skipped
  // for reduced-motion users. Depending on activeImage restarts the timer
  // after any manual change.
  const imageCount = images.length;
  const modalOpen = !!lightboxImg || sizeChartOpen || zoomOpen;
  useEffect(() => {
    if (!AUTOPLAY_ENABLED || imageCount < 2 || paused || modalOpen) return;
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const id = setInterval(() => {
      if (document.hidden) return; // don't spin in background tabs
      setActiveImage((i) => (i + 1) % imageCount);
    }, AUTOPLAY_MS);
    return () => clearInterval(id);
  }, [imageCount, paused, modalOpen, activeImage]);

  // Swipe left/right on the gallery (phones have no hover arrows)
  const touchStartX = useRef(null);
  const onTouchStart = (e) => {
    touchStartX.current = e.touches[0].clientX;
    setPaused(true);
  };
  const onTouchEnd = (e) => {
    setPaused(false);
    if (touchStartX.current == null || images.length < 2) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(dx) > 40) (dx < 0 ? nextImage() : prevImage());
  };

  function handleWish() {
    toggleWishlist(product._id);
    toast.success(wished ? 'Removed from wishlist' : 'Added to wishlist');
  }

  function handleShare() {
    // Share the selected variant, without ?src=discount
    const base = `${window.location.origin}${window.location.pathname}`;
    const url = activeVariant?._id ? `${base}?variant=${activeVariant._id}` : base;
    if (navigator.share) {
      navigator.share({ title: product.name, url }).catch(() => {});
    } else {
      navigator.clipboard.writeText(url);
      toast.success('Link copied!');
    }
  }

  function handleColorChange(v) {
    setActiveVariant(v);
    setActiveImage(0);
    // No-size products keep their hidden size selected when the colour changes
    setActiveSize(noSize ? NO_SIZE : '');
    setQty(1);
  }

  function handleSizeChange(size) {
    setActiveSize(size);
    const s = computeStock(activeVariant, size, activePantId, activeShawlId);
    setQty((q) => (s > 0 && s !== Infinity ? Math.min(q, s) : 1));
  }

  // Gift Packaging
  function handlePantChange(id) {
    setActivePantId(id);
    const s = computeStock(activeVariant, activeSize, id, activeShawlId);
    if (s !== Infinity) setQty((q) => Math.min(q, Math.max(s, 1)));
  }

  // Extra Accessory
  function handleShawlChange(id) {
    setActiveShawlId(id);
    const s = computeStock(activeVariant, activeSize, activePantId, id);
    if (s !== Infinity) setQty((q) => Math.min(q, Math.max(s, 1)));
  }

  function handleCustomPick(groupName, choiceLabel) {
    setCustomPicks((p) => ({ ...p, [groupName]: choiceLabel }));
  }

  function buildCartPayload() {
    return {
      productId: product._id,
      variantId: activeVariant._id,
      comboId: null,
      name: product.name,
      image: activeVariant.images?.[0],
      color: activeVariant.color,
      size: activeSize,
      // Legacy clothing fields: no longer used, sent empty so older cart/order code keeps working
      sleeveType: '',
      zipType: '',
      // Admin-defined options the customer picked: [{ group, choice, price }]
      // (the server re-checks these and recalculates the price itself)
      customSelections,
      // Gift Packaging (key kept as pantOption)
      pantOption: selectedPant
        ? { id: selectedPant._id, name: selectedPant.name, price: selectedPant.price, image: selectedPant.image, sku: selectedPant.sku }
        : null,
      // Extra Accessory (key kept as shawlOption)
      shawlOption: selectedShawl
        ? { id: selectedShawl._id, name: selectedShawl.name, price: selectedShawl.price, image: selectedShawl.image, sku: selectedShawl.sku }
        : null,
      price: unitPrice,
      // 'discount' = bought through the Discounts section. The server re-checks that
      // the discount is still live and recalculates the price itself.
      priceSource,
      weight: product.weight || 0, // grams per piece
      qty,
      stock,
    };
  }

  // Shared validation for Add to Cart and Buy Now
  function validateAndAdd() {
    // A size is only required for categories that use sizes
    if (!noSize && !activeSize) { toast.error('Please select a size'); return false; }
    for (const g of optionGroups) {
      if (g.required !== false && !customPicks[g.name]) {
        toast.error(`Please select ${g.name}`);
        return false;
      }
    }
    if (stock <= 0) { toast.error('This item is out of stock'); return false; }
    if (qty > stock) {
      toast.error(`Only ${stock} left in stock`);
      setQty(stock);
      return false;
    }
    addItem(buildCartPayload());
    return true;
  }

  const handleAddToCart = () => { validateAndAdd(); };
  const handleBuyNow = () => { if (validateAndAdd()) router.push('/checkout'); };

  return (
    <div className={`${body.className} ${display.variable}`} style={{ background: PAPER }}>
      <div className="max-w-5xl mx-auto px-5 sm:px-8 pt-4 sm:pt-16 pb-24 sm:pb-20">
        <div className="grid sm:grid-cols-2 gap-4 sm:gap-16">

          {/* ── Gallery ── */}
          <div className="sm:sticky sm:top-10 sm:self-start">
            {/* Mobile: edge-to-edge (-mx-5 cancels page padding), 4:5 ratio capped
                at 65vh so the whole photo shows without pushing the buy options
                too far down. Desktop: same 4:5 box with rounded corners. */}
            <div
              className="relative -mx-5 sm:mx-0 w-auto sm:w-full aspect-[4/5] max-h-[65vh] sm:max-h-none overflow-hidden sm:rounded-[4px] touch-pan-y"
              style={{ background: BLUSH }}
              onTouchStart={onTouchStart}
              onTouchEnd={onTouchEnd}
              onMouseEnter={() => setPaused(true)}
              onMouseLeave={() => setPaused(false)}
            >
              {/* Tap / click the image to open the zoom viewer */}
              {images[activeImage] && (
                <button
                  type="button"
                  onClick={() => setZoomOpen(true)}
                  aria-label="Zoom image"
                  className="absolute inset-0 cursor-zoom-in"
                >
                  <Image
                    key={images[activeImage]}
                    src={images[activeImage]}
                    alt={product.name}
                    fill
                    sizes="(max-width:640px) 100vw, 48vw"
                    quality={75}
                    className="object-cover"
                    priority={activeImage === 0}
                  />
                </button>
              )}

              {/* Small hint so people know the image can be zoomed */}
              {images[activeImage] && (
                <div
                  className="absolute bottom-3 left-3 z-10 w-8 h-8 flex items-center justify-center rounded-full pointer-events-none"
                  style={{ background: OVERLAY }}
                >
                  <ZoomIn size={15} strokeWidth={1.8} style={{ color: INK }} />
                </div>
              )}

              {/* Like / share, overlaid top-right on the image (all screen sizes) */}
              <div className="absolute top-3 right-3 z-10 flex flex-col gap-2">
                <button
                  onClick={handleWish}
                  aria-label={wished ? 'Remove from wishlist' : 'Save to wishlist'}
                  aria-pressed={wished}
                  className="w-9 h-9 flex items-center justify-center rounded-full active:scale-90 transition-transform"
                  style={{ background: OVERLAY }}
                >
                  <Heart size={17} strokeWidth={1.6} style={{ color: wished ? ROSE : INK }} fill={wished ? ROSE : 'none'} />
                </button>
                <button
                  onClick={handleShare}
                  aria-label="Share"
                  className="w-9 h-9 flex items-center justify-center rounded-full active:scale-90 transition-transform"
                  style={{ background: OVERLAY }}
                >
                  <Share2 size={16} strokeWidth={1.6} style={{ color: INK }} />
                </button>
              </div>

              {images.length > 1 && (
                <>
                  {/* Prev / next: always visible round buttons, turn rose on hover/press */}
                  <button
                    onClick={prevImage}
                    className="group absolute left-2.5 top-1/2 -translate-y-1/2 z-10 w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center rounded-full shadow-md transition active:scale-90 hover:scale-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
                    style={{ background: 'rgba(255,255,255,0.95)', outlineColor: ROSE }}
                    aria-label="Previous image"
                  >
                    <ChevronLeft size={20} strokeWidth={2} className="transition-colors group-hover:text-[#D96B91] group-active:text-[#D96B91]" style={{ color: INK }} />
                  </button>
                  <button
                    onClick={nextImage}
                    className="group absolute right-2.5 top-1/2 -translate-y-1/2 z-10 w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center rounded-full shadow-md transition active:scale-90 hover:scale-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
                    style={{ background: 'rgba(255,255,255,0.95)', outlineColor: ROSE }}
                    aria-label="Next image"
                  >
                    <ChevronRight size={20} strokeWidth={2} className="transition-colors group-hover:text-[#D96B91] group-active:text-[#D96B91]" style={{ color: INK }} />
                  </button>

                  <div
                    className="hidden sm:block absolute bottom-3 right-3 px-2 py-0.5 rounded-full text-[11px] font-medium tracking-wide"
                    style={{ color: INK, background: 'rgba(255,255,255,0.85)' }}
                  >
                    {String(activeImage + 1).padStart(2, '0')} / {String(images.length).padStart(2, '0')}
                  </div>

                  {/* Dots: tappable, active one is a long rose pill */}
                  <div className="absolute bottom-3 left-0 right-0 flex justify-center gap-1.5 z-10">
                    {images.map((_, i) => (
                      <button
                        key={i}
                        onClick={() => setActiveImage(i)}
                        aria-label={`Go to image ${i + 1}`}
                        aria-current={i === activeImage}
                        className="py-2 px-0.5"
                      >
                        <span
                          className="block rounded-full"
                          style={{
                            width: i === activeImage ? 20 : 7,
                            height: 7,
                            background: i === activeImage ? ROSE : 'rgba(255,255,255,0.85)',
                            boxShadow: '0 0 0 1px rgba(74,33,27,0.15)',
                            transition: 'width .25s, background .25s',
                          }}
                        />
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>

            {images.length > 1 && (
              <div className="hidden sm:flex gap-3 mt-3">
                {images.map((img, i) => (
                  <button
                    key={i}
                    onClick={() => setActiveImage(i)}
                    aria-label={`Show image ${i + 1}`}
                    aria-current={i === activeImage}
                    className="relative w-12 h-[60px] overflow-hidden shrink-0 transition-all hover:opacity-100"
                    style={{
                      opacity: i === activeImage ? 1 : 0.5,
                      borderRadius: '3px',
                      boxShadow: i === activeImage ? `0 0 0 2px ${ROSE}` : 'none',
                    }}
                  >
                    <Image src={img} alt="" fill sizes="48px" quality={50} className="object-cover" />
                  </button>
                ))}
              </div>
            )}

          </div>

          {/* ── Details ── */}
          <div className="flex flex-col">
            {product.category?.name && (
              <p className="text-[11px] font-medium uppercase tracking-[0.18em] mb-1.5 sm:mb-2" style={{ color: ROSE }}>
                {product.category.name}
              </p>
            )}

            <h1
              className={`${display.className} text-[20px] sm:text-[32px] leading-[1.15]`}
              style={{ color: MAROON, fontWeight: 400, letterSpacing: '-0.01em' }}
            >
              {product.name}
            </h1>

            {product.isReadyToShip && (
              <span
                className="inline-block mt-2 sm:mt-2.5 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide w-fit"
                style={{ background: BLUSH, color: MAROON, borderRadius: '4px' }}
              >
                Ready to Ship
              </span>
            )}

            {/* <div className="flex items-center gap-1.5 mt-1.5 sm:mt-2.5 text-sm" style={{ color: INK_SOFT }}>
              <Star size={13} strokeWidth={1.5} style={{ fill: GOLD, color: GOLD }} />
              <span style={{ color: INK }}>{product.rating?.toFixed?.(1) ?? product.rating}</span>
              <span>· {product.reviewCount} reviews</span>
            </div> */}

            <div className="flex items-baseline gap-3 mt-3 sm:mt-6">
              <span className={`${display.className} text-[22px] sm:text-[26px]`} style={{ color: INK, fontWeight: 500 }}>
                {showFrom && <span className="text-xs font-normal mr-1.5" style={{ color: INK_SOFT }}>From</span>}
                {formatINR(unitPrice)}
              </span>
              {unitCompareAtPrice > unitPrice && (
                <span className="line-through text-sm" style={{ color: NEUTRAL }}>
                  {formatINR(unitCompareAtPrice)}
                </span>
              )}
              {discount > 0 && (
                <span className="text-xs font-semibold" style={{ color: ROSE }}>
                  {discount}% off
                </span>
              )}
            </div>
            {useDiscount && (
              <p className="text-xs mt-1 font-medium" style={{ color: ROSE }}>
                Discount offer price
              </p>
            )}
            {addonTotal > 0 && (
              <p className="text-xs mt-1" style={{ color: INK_SOFT }}>
                Includes {formatINR(addonTotal)} for selected options
              </p>
            )}

            {/* Material (stored as `fabric`) */}
            {product.fabric && (
              <p className="hidden sm:block text-sm mt-3" style={{ color: INK_SOFT }}>
                Material <span style={{ color: INK }}>— {product.fabric}</span>
              </p>
            )}

            <div className="mt-4 pt-4 sm:mt-8 sm:pt-8" style={{ borderTop: `1px solid ${LINE}` }}>
              {/* Inside ColorSizeSelector: pantOptions = "Gift Packaging", shawlOptions = "Extra Accessory" */}
              <ColorSizeSelector
                variants={visibleVariants}
                activeVariant={activeVariant}
                onColorChange={handleColorChange}
                activeSize={activeSize}
                onSizeChange={handleSizeChange}
                hideSizes={noSize}
                categoryType={product.category?.type}
                sizeChartImages={sizeChartImages}
                onViewSizeChart={() => setSizeChartOpen(true)}
                pantOptions={product.pantOptions}
                activePantId={activePantId}
                onPantChange={handlePantChange}
                shawlOptions={product.shawlOptions}
                activeShawlId={activeShawlId}
                onShawlChange={handleShawlChange}
                formatINR={formatINR}
              />

              {/* Admin-defined customization options (type -> choices, each with optional extra price) */}
              <CustomOptionsSelector
                groups={optionGroups}
                picks={customPicks}
                onPick={handleCustomPick}
                formatINR={formatINR}
              />
            </div>

            <div className="flex items-center gap-4 mt-4 sm:mt-6">
              <p className="text-sm" style={{ color: INK_SOFT }}>Qty</p>
              <div className="flex items-center gap-4">
                <button onClick={() => setQty((q) => Math.max(1, q - 1))} className="text-base leading-none" style={{ color: INK }} aria-label="Decrease quantity">
                  −
                </button>
                <span className="text-sm font-medium w-4 text-center" style={{ color: INK }}>{qty}</span>
                <button
                  onClick={() => setQty((q) => (stock > 0 && finiteStock ? Math.min(stock, q + 1) : q + 1))}
                  disabled={plusDisabled || soldOut}
                  className="text-base leading-none disabled:opacity-30 disabled:cursor-not-allowed"
                  style={{ color: INK }}
                  aria-label="Increase quantity"
                >
                  +
                </button>
              </div>
              {lowStockLeft && (
                <span className="text-xs font-medium" style={{ color: GOLD_DARK }}>Only {lowStockLeft} left</span>
              )}
              {soldOut && (
                <span className="text-xs" style={{ color: INK_SOFT }}>Out of stock</span>
              )}
            </div>

            {/* Desktop CTAs: mobile uses the sticky bar */}
            <div className="hidden sm:flex flex-col gap-2.5 mt-8">
              <button
                onClick={handleBuyNow}
                disabled={soldOut}
                className="w-full flex items-center justify-center gap-2 font-semibold py-3.5 transition-colors bg-[#D96B91] hover:bg-[#C77A91] active:bg-[#C77A91] disabled:opacity-40 disabled:cursor-not-allowed"
                style={{ color: CARD, borderRadius: '4px' }}
              >
                <Zap size={16} fill={CARD} /> {soldOut ? 'Out of Stock' : 'Buy Now'}
              </button>
              <button
                onClick={handleAddToCart}
                disabled={soldOut}
                className="w-full flex items-center justify-center gap-2 font-medium py-3.5 transition-colors hover:bg-[#F8DDE6] disabled:opacity-40 disabled:cursor-not-allowed"
                style={{ border: `1px solid ${MAROON}`, color: MAROON, background: CARD, borderRadius: '4px' }}
              >
                <ShoppingBag size={15} /> {soldOut ? 'Out of Stock' : 'Add to Cart'}
              </button>
            </div>

            {product.description && (
              <div className="mt-6 pt-6 sm:mt-8 sm:pt-8 text-sm leading-relaxed" style={{ color: INK_SOFT, borderTop: `1px solid ${LINE}` }}>
                <h3 className="text-[11px] font-medium uppercase tracking-[0.18em] mb-3" style={{ color: MAROON }}>
                  Description
                </h3>
                <p className="whitespace-pre-wrap break-words">{product.description}</p>
              </div>
            )}

            <div className="h-4 sm:h-0" />
          </div>
        </div>

        {/* Reviews: content-visibility skips rendering work until scrolled near */}
        {/* {reviews?.length > 0 && (
          <div className="mt-20 sm:mt-28" style={{ contentVisibility: 'auto', containIntrinsicSize: '0 600px' }}>
            <h2 className="text-[11px] font-medium uppercase tracking-[0.18em] mb-8" style={{ color: MAROON }}>
              Customer Reviews
            </h2>
            <div className="grid sm:grid-cols-2 gap-x-12 gap-y-8">
              {reviews.map((r) => (
                <div key={r._id} className="pt-5" style={{ borderTop: `1px solid ${LINE}` }}>
                  <div className="flex items-center gap-1 mb-2 text-xs" style={{ color: INK_SOFT }}>
                    <Star size={12} strokeWidth={1.5} style={{ fill: GOLD, color: GOLD }} />
                    <span style={{ color: INK }}>{r.rating}</span>
                    {r.isVerifiedPurchase && (
                      <span className="ml-1" style={{ color: NEUTRAL }}>· Verified purchase</span>
                    )}
                  </div>

                  <p className={`${display.className} text-sm leading-relaxed`} style={{ color: INK }}>
                    {r.comment}
                  </p>

                  {r.images?.length > 0 && (
                    <div className="flex gap-2 mt-3 flex-wrap">
                      {r.images.map((img, i) => (
                        <button
                          key={i}
                          onClick={() => setLightboxImg(img)}
                          className="relative w-14 h-14 overflow-hidden shrink-0"
                          style={{ borderRadius: '3px', background: BLUSH }}
                        >
                          <Image src={img} alt="" fill className="object-cover" sizes="56px" quality={50} />
                        </button>
                      ))}
                    </div>
                  )}

                  <p className="text-xs mt-3" style={{ color: INK_SOFT }}>{r.customerName}</p>
                </div>
              ))}
            </div>
          </div>
        )} */}

        {/* Related */}
        {related?.length > 0 && (
          <div className="mt-20 sm:mt-28" style={{ contentVisibility: 'auto', containIntrinsicSize: '0 500px' }}>
            <h2 className="text-[11px] font-medium uppercase tracking-[0.18em] mb-8" style={{ color: MAROON }}>
              You may also like
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-6 gap-y-10">
              {related.map((p) => <ProductCard key={p.cardKey || p._id} product={p} />)}
            </div>
          </div>
        )}
      </div>

      {/* Sticky mobile buy bar: portaled to <body> so no ancestor breaks fixed positioning */}
      {mounted && createPortal(
        <div
          className="sm:hidden fixed bottom-0 left-0 right-0 flex items-center gap-3 px-5 py-3"
          style={{ background: CARD, borderTop: `1px solid ${LINE}`, zIndex: 9999 }}
        >
          <div className="shrink-0">
            <p className="text-base font-medium leading-none" style={{ color: INK }}>
              {showFrom && <span className="text-[11px] font-normal mr-1" style={{ color: INK_SOFT }}>From</span>}
              {formatINR(unitPrice)}
            </p>
            {unitCompareAtPrice > unitPrice && (
              <p className="text-[11px] line-through leading-none mt-1" style={{ color: NEUTRAL }}>
                {formatINR(unitCompareAtPrice)}
              </p>
            )}
          </div>
          <button
            onClick={handleAddToCart}
            disabled={soldOut}
            className="flex-1 flex items-center justify-center gap-1.5 font-medium py-2.5 text-sm disabled:opacity-40"
            style={{ border: `1px solid ${MAROON}`, color: MAROON, background: CARD, borderRadius: '4px' }}
          >
            <ShoppingBag size={15} /> Cart
          </button>
          <button
            onClick={handleBuyNow}
            disabled={soldOut}
            className="flex-1 flex items-center justify-center gap-1.5 font-semibold py-2.5 text-sm transition-colors bg-[#D96B91] active:bg-[#C77A91] disabled:opacity-40"
            style={{ color: CARD, borderRadius: '4px' }}
          >
            <Zap size={15} fill={CARD} /> {soldOut ? 'Sold out' : 'Buy now'}
          </button>
        </div>,
        document.body
      )}

      {/* Lazy-loaded modals: no JS cost until opened */}
      {mounted && lightboxImg && <Lightbox src={lightboxImg} onClose={() => setLightboxImg(null)} />}
      {mounted && sizeChartOpen && sizeChartImages.length > 0 && (
        <SizeChartModal images={sizeChartImages} onClose={() => setSizeChartOpen(false)} />
      )}
      {mounted && zoomOpen && images.length > 0 && (
        <ImageZoomModal
          images={images}
          index={activeImage}
          onIndexChange={setActiveImage}
          onClose={() => setZoomOpen(false)}
          alt={product.name}
        />
      )}
    </div>
  );
}