'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { CheckCircle2 } from 'lucide-react';
import { formatINR } from '@/lib/utils';

// Theme: rose pink / champagne gold / maroon (keep in sync with the homepage)
const INK = '#4A211B';                     // Dark Brown: primary text
const INK_SOFT = '#8A5F58';                // muted brown: secondary text
const ROSE = '#D96B91';                    // Rose Pink: success icon
const BLUSH = '#F8DDE6';                   // Blush Pink: icon circle background
const GOLD = '#D4AF37';                    // Champagne Gold: ring around the success icon
const PAPER = '#FDF2F5';                   // Soft Pink: page background
const CARD = '#FFFFFF';                    // Pure White: summary card, outline button
const MAROON = '#702D24';                  // Deep Maroon: heading, total, outline button
const LINE = 'rgba(183, 110, 121, 0.35)';  // Rose Gold at 35%: borders / dividers
const FONT_SERIF = "Georgia, 'Times New Roman', serif";

export default function OrderSuccessPage() {
  const { id } = useParams();
  const [order, setOrder] = useState(null);

  useEffect(() => {
    fetch(`/api/orders/${id}`)
      .then((r) => r.json())
      .then((d) => setOrder(d.order));
  }, [id]);

  if (!order) {
    return (
      <div className="min-h-[60vh]" style={{ background: PAPER }}>
        <div className="max-w-xl mx-auto px-4 py-24 text-center text-sm" style={{ color: INK_SOFT }}>
          Loading…
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[60vh]" style={{ background: PAPER }}>
      <div className="max-w-xl mx-auto px-5 py-20 text-center">
        <div
          className="inline-flex items-center justify-center w-16 h-16 mb-5"
          style={{ background: BLUSH, border: `1.5px solid ${GOLD}`, borderRadius: '50%' }}
        >
          <CheckCircle2 size={30} strokeWidth={1.5} style={{ color: ROSE }} />
        </div>

        <h1 className="text-[24px] sm:text-[28px]" style={{ fontFamily: FONT_SERIF, color: MAROON }}>
          Order placed successfully
        </h1>

        <div
          className="mt-6 py-4 px-5 max-w-xs mx-auto space-y-2"
          style={{ background: CARD, border: `1px solid ${LINE}`, borderRadius: '4px' }}
        >
          <p className="text-sm flex justify-between gap-4" style={{ color: INK_SOFT }}>
            Order number <span style={{ color: INK }}>{order.orderNumber}</span>
          </p>
          <p className="text-sm flex justify-between gap-4" style={{ color: INK_SOFT }}>
            Total <span className="font-semibold" style={{ color: MAROON }}>{formatINR(order.total)}</span>
          </p>
        </div>

        <p className="text-xs mt-5" style={{ color: INK_SOFT }}>
          We&rsquo;ll send updates to {order.customer?.phone}
        </p>

        <div className="flex flex-col sm:flex-row gap-3 justify-center mt-9">
          <Link
            href={`/invoice/${order._id}`}
            className="px-6 py-3 text-sm font-medium transition-colors hover:bg-[#F8DDE6]"
            style={{ border: `1px solid ${MAROON}`, color: MAROON, background: CARD, borderRadius: '4px' }}
          >
            View Invoice
          </Link>
          <Link
            href="/"
            className="px-6 py-3 text-sm font-semibold text-white transition-colors bg-[#D96B91] hover:bg-[#C77A91]"
            style={{ borderRadius: '4px' }}
          >
            Continue Shopping
          </Link>
        </div>
      </div>
    </div>
  );
}