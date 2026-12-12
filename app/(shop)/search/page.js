'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Search } from 'lucide-react';
import ProductCard from '@/components/ProductCard';

// Theme: rose pink / champagne gold / maroon (keep in sync with the homepage)
const ROSE = '#D96B91';        // Rose Pink: primary (query highlight, icon)
const BLUSH = '#F8DDE6';       // Blush Pink: loading placeholders
const PAPER = '#FDF2F5';       // Soft Pink: page background
const MAROON = '#702D24';      // Deep Maroon: headings
const INK_SOFT = '#8A5F58';    // muted Dark Brown: secondary text
const FONT_SERIF = "Georgia, 'Times New Roman', serif";

function SearchResults() {
  const params = useSearchParams();
  const q = params.get('q') || '';
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/search?q=${encodeURIComponent(q)}`)
      .then((r) => r.json())
      .then((d) => setProducts(d.products || []))
      .catch(() => setProducts([]))
      .finally(() => setLoading(false));
  }, [q]);

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <h1
        className="text-2xl font-semibold tracking-tight mb-1"
        style={{ color: MAROON, fontFamily: FONT_SERIF }}
      >
        Search results for “<span style={{ color: ROSE }}>{q}</span>”
      </h1>
      <p className="text-sm mb-6" style={{ color: INK_SOFT }}>
        {loading ? 'Searching…' : `${products.length} product${products.length === 1 ? '' : 's'} found`}
      </p>

      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="aspect-[3/4] rounded-xl animate-pulse" style={{ background: BLUSH }} />
          ))}
        </div>
      ) : products.length === 0 ? (
        <div className="py-16 text-center">
          <Search size={28} strokeWidth={1.5} className="mx-auto mb-3" style={{ color: ROSE, opacity: 0.7 }} />
          <p className="text-sm" style={{ color: INK_SOFT }}>No products matched your search.</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {products.map((p) => <ProductCard key={p._id} product={p} />)}
        </div>
      )}
    </div>
  );
}

export default function SearchPage() {
  return (
    <div className="min-h-[60vh]" style={{ background: PAPER }}>
      <Suspense
        fallback={
          <div className="max-w-7xl mx-auto px-4 py-20 text-center text-sm" style={{ color: INK_SOFT }}>
            Loading…
          </div>
        }
      >
        <SearchResults />
      </Suspense>
    </div>
  );
}