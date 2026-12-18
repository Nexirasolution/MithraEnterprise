'use client';

import { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useCart, cartKey, formatSelections } from '@/components/CartContext';
import DeliveryBadge from '@/components/DeliveryBadge';
import { formatINR } from '@/lib/utils';
import { Trash2, ShoppingBag, Weight } from 'lucide-react';

// Theme: rose pink / champagne gold / maroon (keep in sync with the homepage)
const INK = '#4A211B';                     // Dark Brown: primary text
const INK_SOFT = '#8A5F58';                // muted brown: secondary text
const ROSE = '#D96B91';                    // Rose Pink: primary (icon, unit price)
const MAROON = '#702D24';                  // Deep Maroon: headings, subtotal
const BLUSH = '#F8DDE6';                   // Blush Pink: image placeholder, weight bar
const GOLD_LIGHT = '#F5E6A8';              // Light Gold: "Offer price" badge
const PAPER = '#FDF2F5';                   // Soft Pink: page background
const CARD = '#FFFFFF';                    // Pure White: cart list, qty stepper
const LINE = 'rgba(183, 110, 121, 0.35)';  // Rose Gold at 35%: borders / dividers
const FONT_SERIF = "Georgia, 'Times New Roman', serif";

const primaryBtn =
  'text-sm font-semibold text-white transition-colors bg-[#D96B91] hover:bg-[#C77A91]';

export default function CartPage() {
  const { items, updateQty, removeItem, subtotal, totalPieces } = useCart();
  const [totalWeight, setTotalWeight] = useState(null); // grams, from the server

  // The server looks up product / combo weights in the database
  // (same request the checkout page uses for shipping).
  useEffect(() => {
    setTotalWeight(null);
    if (items.length === 0) return;

    let cancelled = false; // ignore replies for an older cart
    (async () => {
      try {
        const res = await fetch('/api/admin/settings', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            subtotal,
            totalQty: totalPieces,
            state: '',
            items: items.map((i) => ({
              productId: i.productId,
              comboId: i.comboId,
              isCombo: i.isCombo || false,
              qty: i.qty,
              packDetails: i.packDetails,
            })),
          }),
        });
        const data = await res.json();
        if (!cancelled && res.ok && data.totalWeight > 0) {
          setTotalWeight(data.totalWeight);
        }
      } catch {
        // Weight is only for information, so the cart still works without it.
      }
    })();

    return () => { cancelled = true; };
  }, [items, subtotal, totalPieces]);

  if (items.length === 0) {
    return (
      <div className="min-h-[60vh]" style={{ background: PAPER }}>
        <div className="max-w-md mx-auto px-5 py-24 text-center">
          <ShoppingBag size={28} strokeWidth={1.5} className="mx-auto mb-4" style={{ color: ROSE, opacity: 0.7 }} />
          <p className="text-[15px] mb-1" style={{ color: MAROON, fontFamily: FONT_SERIF }}>Your cart is empty</p>
          <p className="text-sm mb-7" style={{ color: INK_SOFT }}>Add something beautiful from our collection.</p>
          <Link href="/" className={`inline-block px-6 py-3 ${primaryBtn}`} style={{ borderRadius: '4px' }}>
            Continue Shopping
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div style={{ background: PAPER }}>
      <div className="max-w-3xl mx-auto px-5 sm:px-8 py-10 sm:py-14">
        {/* Heading + delivery badge */}
        <div className="flex items-center justify-between gap-3 mb-8">
          <h1 className="shrink-0 text-[24px] sm:text-[28px]" style={{ fontFamily: FONT_SERIF, color: MAROON }}>
            Your Cart
          </h1>
          <div className="flex-1 min-w-0 flex justify-end">
            <DeliveryBadge />
          </div>
        </div>

        <div
          className="px-4 sm:px-5"
          style={{ background: CARD, border: `1px solid ${LINE}`, borderRadius: '4px' }}
        >
          {items.map((item, idx) => {
            const key = cartKey(item);
            const selText = formatSelections(item);
            const legacy = [item.sleeveType, item.zipType].filter(Boolean).join(' · ');
            const details = [selText, legacy].filter(Boolean).join(' · ');
            return (
              <div
                key={key}
                className="flex gap-4 py-5"
                style={{ borderTop: idx === 0 ? 'none' : `1px solid ${LINE}` }}
              >
                {/* Product image */}
                <div className="relative shrink-0 w-16 h-20 sm:w-20 sm:h-24 overflow-hidden" style={{ background: BLUSH, borderRadius: '3px' }}>
                  <Image src={item.image || '/placeholder.png'} alt={item.name} fill className="object-cover" />
                </div>

                {/* Product info */}
                <div className="flex-1 min-w-0">
                  <p className="text-sm line-clamp-1" style={{ color: INK }}>{item.name}</p>
                  <p className="text-xs mt-1" style={{ color: INK_SOFT }}>
                    Color: {item.color} &nbsp;·&nbsp; Size: {item.size}
                  </p>
                  {details && (
                    <p className="text-xs mt-0.5" style={{ color: INK_SOFT }}>{details}</p>
                  )}
                  {item.isCombo && item.pieces > 1 && (
                    <p className="text-xs mt-0.5" style={{ color: INK_SOFT }}>
                      {item.pieces} pieces{item.qty > 1 ? ` each · ${item.qty * item.pieces} total` : ''}
                    </p>
                  )}
                  <p className="text-sm mt-1.5 font-medium" style={{ color: ROSE }}>
                    {formatINR(item.price)}
                    {item.priceSource === 'discount' && (
                      <span
                        className="ml-2 text-[10px] uppercase tracking-wider px-1.5 py-0.5"
                        style={{ background: GOLD_LIGHT, color: MAROON, borderRadius: '2px' }}
                      >
                        Offer price
                      </span>
                    )}
                  </p>

                  {/* Qty controls + remove */}
                  <div className="flex items-center gap-4 mt-3">
                    <div className="flex items-center" style={{ border: `1px solid ${LINE}`, borderRadius: '3px', background: CARD }}>
                      <button
                        onClick={() => updateQty(key, item.qty - 1)}
                        className="px-2.5 py-1 text-sm transition-colors hover:bg-[#F8DDE6] active:bg-[#F8DDE6]"
                        style={{ color: INK }}
                        aria-label="Decrease quantity"
                      >
                        −
                      </button>
                      <span className="px-3 py-1 text-sm" style={{ color: INK, borderLeft: `1px solid ${LINE}`, borderRight: `1px solid ${LINE}` }}>
                        {item.qty}
                      </span>
                      <button
                        onClick={() => updateQty(key, item.qty + 1)}
                        className="px-2.5 py-1 text-sm transition-colors hover:bg-[#F8DDE6] active:bg-[#F8DDE6]"
                        style={{ color: INK }}
                        aria-label="Increase quantity"
                      >
                        +
                      </button>
                    </div>

                    <button
                      onClick={() => removeItem(key)}
                      className="transition-colors text-[#8A5F58] hover:text-[#B0503A]"
                      aria-label="Remove item"
                    >
                      <Trash2 size={15} strokeWidth={1.5} />
                    </button>
                  </div>
                </div>

                {/* Line total */}
                <p className="text-sm font-medium shrink-0 self-start pt-0.5" style={{ color: INK }}>
                  {formatINR(item.price * item.qty)}
                </p>
              </div>
            );
          })}
        </div>

        {/* Total weight */}
        {totalWeight !== null && (
          <div
            className="flex items-center gap-2.5 mt-3 px-4 py-2.5 text-sm font-semibold"
            style={{ background: BLUSH, color: INK, borderRadius: '4px' }}
          >
            <Weight size={18} strokeWidth={1.75} />
            Weight: {Math.round(totalWeight)} gm
          </div>
        )}

        {/* Subtotal */}
        <div className="flex items-center justify-between pt-6 mt-2">
          <span className="text-sm" style={{ color: INK_SOFT }}>Subtotal</span>
          <span className="text-lg font-semibold" style={{ color: MAROON, fontFamily: FONT_SERIF }}>{formatINR(subtotal)}</span>
        </div>

        {/* Checkout CTA */}
        <Link
          href="/checkout"
          className={`block w-full text-center mt-6 py-3.5 ${primaryBtn}`}
          style={{ borderRadius: '4px' }}
        >
          Proceed to Checkout
        </Link>
      </div>
    </div>
  );
}
