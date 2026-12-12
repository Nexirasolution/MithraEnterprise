'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Cormorant_Garamond, Jost } from 'next/font/google';
import { ChevronLeft, ChevronRight, Flame, Crown } from 'lucide-react';
import ProductCard from '@/components/ProductCard';

const display = Cormorant_Garamond({ subsets: ['latin'], weight: ['600', '700'], display: 'swap' });
const sans = Jost({ subsets: ['latin'], weight: ['300', '400', '500', '600'], display: 'swap' });

// Rose pink / champagne gold / maroon tokens (same as Navbar)
const ROSE = '#D96B91';
const BLUSH = '#F8DDE6';
const GOLD = '#D4AF37';
const GOLD_LIGHT = '#F5E6A8';
const MAROON = '#702D24';
const INK = '#4A211B';
const WHITE = '#FFFFFF';

const styles = `
  @keyframes ts-in { from { opacity: 0; transform: translateY(36px); } to { opacity: 1; transform: none; } }
  @keyframes ts-head { from { opacity: 0; transform: translateY(20px); } to { opacity: 1; transform: none; } }
  @keyframes ts-shimmer { to { background-position: 200% 0; } }

  .ts-head, .ts-item { opacity: 0; }
  .ts-visible .ts-head { animation: ts-head .8s cubic-bezier(.22,1,.36,1) forwards; }
  .ts-visible .ts-item { animation: ts-in .8s cubic-bezier(.22,1,.36,1) forwards; animation-delay: calc(var(--i) * 90ms + 150ms); }

  .ts-scroll { scrollbar-width: none; }
  .ts-scroll::-webkit-scrollbar { display: none; }

  .ts-card { transition: transform .45s cubic-bezier(.22,1,.36,1), box-shadow .45s ease; }
  .ts-card:hover { transform: translateY(-8px); }

  .ts-rank { transition: color .4s ease, letter-spacing .4s ease; }
  .ts-card:hover .ts-rank { color: ${GOLD}; letter-spacing: .04em; }

  .ts-gold {
    background: linear-gradient(90deg, ${GOLD}, ${GOLD_LIGHT}, ${GOLD}); background-size: 200% 100%;
    -webkit-background-clip: text; background-clip: text; color: transparent;
    animation: ts-shimmer 4s linear infinite;
  }

  .ts-arrow { transition: background-color .25s ease, color .25s ease, transform .25s ease, opacity .25s ease; }
  .ts-arrow:not(:disabled):hover { background: ${GOLD}; color: ${INK}; transform: scale(1.08); }
  .ts-arrow:disabled { opacity: .35; cursor: not-allowed; }

  @media (prefers-reduced-motion: reduce) {
    .ts-head, .ts-item { opacity: 1; animation: none !important; }
    .ts-gold { animation: none; color: ${GOLD}; }
    .ts-card, .ts-card:hover { transition: none; transform: none; }
  }
`;

// `products` must already be card-shaped (toCardProduct on the server).
export default function TopSellers({ products = [] }) {
  const sectionRef = useRef(null);
  const trackRef = useRef(null);
  const [visible, setVisible] = useState(false);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);
  const [progress, setProgress] = useState(0);

  // Play the entrance animation once the section scrolls into view
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    if (!('IntersectionObserver' in window)) return setVisible(true);
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setVisible(true);
          io.disconnect();
        }
      },
      { threshold: 0.15 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Keep arrows + progress bar in sync with the scroll position
  const update = useCallback(() => {
    const t = trackRef.current;
    if (!t) return;
    const max = t.scrollWidth - t.clientWidth;
    setCanPrev(t.scrollLeft > 4);
    setCanNext(t.scrollLeft < max - 4);
    setProgress(max > 0 ? t.scrollLeft / max : 1);
  }, []);

  useEffect(() => {
    update();
    const t = trackRef.current;
    if (!t) return;
    t.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      t.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [update, products.length]);

  const scrollByPage = (dir) => {
    const t = trackRef.current;
    if (t) t.scrollBy({ left: dir * t.clientWidth * 0.85, behavior: 'smooth' });
  };

  if (!products.length) return null;

  // Width of the visible part of the progress bar (how much of the row fits on screen)
  const thumb = Math.min(100, Math.max(18, 100 / Math.max(1, products.length / 3.5)));

  return (
    <section
      ref={sectionRef}
      className={`relative overflow-hidden py-20 sm:py-24 ${sans.className} ${visible ? 'ts-visible' : ''}`}
      style={{ background: `radial-gradient(120% 80% at 50% 0%, #8E3B4E 0%, ${MAROON} 50%, #3E1A16 100%)` }}
    >
      <style dangerouslySetInnerHTML={{ __html: styles }} />

      {/* Decorative dotted texture + glows */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.08]"
        style={{ backgroundImage: `radial-gradient(${GOLD_LIGHT} 1px, transparent 1px)`, backgroundSize: '22px 22px' }}
      />
      <div aria-hidden="true" className="pointer-events-none absolute -top-32 -right-32 w-96 h-96 rounded-full blur-3xl opacity-20" style={{ background: ROSE }} />
      <div aria-hidden="true" className="pointer-events-none absolute -bottom-40 -left-24 w-96 h-96 rounded-full blur-3xl opacity-15" style={{ background: GOLD }} />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6">
        {/* Heading row */}
        <div className="ts-head flex flex-col sm:flex-row sm:items-end sm:justify-between gap-6 mb-10">
          <div className="text-center sm:text-left">
            <span className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[4px]" style={{ color: GOLD_LIGHT }}>
              <Flame size={13} style={{ color: GOLD }} /> Trending now
            </span>
            <h2 className={`${display.className} mt-2 text-[38px] sm:text-[52px] leading-[1.02] font-semibold text-white`}>
              Top <span className="ts-gold italic">Sellers</span>
            </h2>
            <p className="mt-3 text-[14px] sm:text-[15px] font-light max-w-[42ch] mx-auto sm:mx-0" style={{ color: BLUSH }}>
              The pieces our customers keep coming back for.
            </p>
          </div>

          {/* Arrows (hidden on phones, where swiping is natural) */}
          <div className="hidden sm:flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => scrollByPage(-1)}
              disabled={!canPrev}
              aria-label="Previous top sellers"
              className="ts-arrow flex items-center justify-center w-12 h-12 rounded-full"
              style={{ border: `1px solid ${GOLD}`, color: GOLD_LIGHT }}
            >
              <ChevronLeft size={20} strokeWidth={1.6} />
            </button>
            <button
              type="button"
              onClick={() => scrollByPage(1)}
              disabled={!canNext}
              aria-label="Next top sellers"
              className="ts-arrow flex items-center justify-center w-12 h-12 rounded-full"
              style={{ border: `1px solid ${GOLD}`, color: GOLD_LIGHT }}
            >
              <ChevronRight size={20} strokeWidth={1.6} />
            </button>
          </div>
        </div>

        {/* Track: vertical padding leaves room for the hover lift + badges,
            negative margin lets cards run to the screen edge on phones */}
        <div
          ref={trackRef}
          className="ts-scroll flex gap-4 sm:gap-6 overflow-x-auto snap-x snap-mandatory scroll-smooth -mx-4 px-4 sm:mx-0 sm:px-0 pt-4 pb-8"
        >
          {products.map((p, i) => (
            <div
              key={p._id || p.slug || i}
              className="ts-item snap-start shrink-0 w-[74%] sm:w-[44%] md:w-[31%] lg:w-[23%]"
              style={{ '--i': Math.min(i, 5) }}
            >
              <div className="ts-card h-full flex flex-col">
                {/* Rank row: sits above the photo so it never covers the card's own badges */}
                <div className="flex items-center justify-between px-1.5 pb-3">
                  <span className={`${display.className} ts-rank text-[34px] font-bold leading-none`} style={{ color: GOLD_LIGHT }}>
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  {i < 3 ? (
                    <span
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-semibold uppercase tracking-[1.5px]"
                      style={{ background: i === 0 ? GOLD : GOLD_LIGHT, color: INK }}
                    >
                      {i === 0 ? <Crown size={11} /> : <Flame size={11} />}
                      {i === 0 ? 'No.1' : `Top ${i + 1}`}
                    </span>
                  ) : (
                    <span className="h-px w-12" style={{ background: `linear-gradient(90deg, transparent, ${GOLD})` }} />
                  )}
                </div>
                <div className="flex-1"><ProductCard product={p} /></div>
              </div>
            </div>
          ))}
        </div>

        {/* Progress bar */}
        {products.length > 1 && (
          <div className="mx-auto sm:mx-0 max-w-xs sm:max-w-sm h-[3px] rounded-full overflow-hidden" style={{ background: 'rgba(255,255,255,.15)' }}>
            <div
              className="h-full rounded-full transition-[margin] duration-150"
              style={{
                width: `${thumb}%`,
                marginLeft: `${progress * (100 - thumb)}%`,
                background: `linear-gradient(90deg, ${GOLD}, ${GOLD_LIGHT})`,
              }}
            />
          </div>
        )}
      </div>
    </section>
  );
}