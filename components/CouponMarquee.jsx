'use client';

import { useEffect, useState } from 'react';

// Theme: rose pink / champagne gold.
// Keep these tokens in sync with Navbar if you tweak the palette.
const BG = '#702D24';     // Deep Maroon
const TEXT = '#FDF2F5';   // Soft Pink text
const ACCENT = '#F5E6A8'; // Light Gold: separators
const FONT = "Georgia, 'Times New Roman', serif";

export default function CouponMarquee() {
  const [messages, setMessages] = useState([]);

  useEffect(() => {
    fetch('/api/admin/settings')
      .then((r) => r.json())
      .then((d) => {
        const m = d.settings?.marquee;
        setMessages(m && m.enabled !== false ? (m.messages || []).filter(Boolean) : []);
      })
      .catch(() => {});
  }, []);

  if (!messages.length) return null;

  // Repeat short lists so the strip fills wide screens, then double it for a seamless loop
  const half = Array(Math.ceil(6 / messages.length)).fill(messages).flat();
  const items = [...half, ...half];

  return (
    <div className="relative overflow-hidden py-2" style={{ background: BG }}>
      {/* Fade edges */}
      <div
        className="pointer-events-none absolute left-0 top-0 bottom-0 w-12 z-10"
        style={{ background: `linear-gradient(to right, ${BG}, transparent)` }}
      />
      <div
        className="pointer-events-none absolute right-0 top-0 bottom-0 w-12 z-10"
        style={{ background: `linear-gradient(to left, ${BG}, transparent)` }}
      />

      <div className="flex animate-marquee whitespace-nowrap w-max">
        {items.map((text, i) => (
          <span
            key={i}
            className="inline-flex items-center text-[12px] tracking-[0.3px]"
            style={{ color: TEXT, fontFamily: FONT }}
          >
            <span className="mx-8" style={{ color: ACCENT }}>—</span>
            {text}
          </span>
        ))}
      </div>
    </div>
  );
}