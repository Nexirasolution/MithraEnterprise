// lib/variantCards.js
// One card per IN-STOCK variant; sold-out variants are hidden.
// A product with every variant sold out gets no card at all.
// Each card holds ONLY its own variant, so ProductCard's
// stock, image and price checks apply to that variant alone.

import { getVariantTotalStock } from '@/lib/stock';

// MongoDB filter: only products with at least one variant in stock
export function inStockQuery() {
  return {
    $or: [
      { variants: { $elemMatch: { stockMode: 'common', commonStock: { $gt: 0 } } } },
      { variants: { $elemMatch: { stockMode: { $ne: 'common' }, 'sizes.stock': { $gt: 0 } } } },
    ],
  };
}

export function toVariantCards(products = [], mapCard = (p) => p) {
  return products.flatMap((product) => {
    if (!product.variants?.length) return [];

    const shown = product.variants.filter((v) => getVariantTotalStock(v) > 0);

    return shown.map((variant) => {
      const variantId = String(variant._id);

      // Lowest price of this variant (a size may have its own price)
      const prices = (variant.sizes || []).map((s) =>
        Number(s.price) > 0 ? Number(s.price) : Number(variant.price) || 0
      );
      const price = prices.length ? Math.min(...prices) : variant.price;

      // Narrow to this variant BEFORE mapping, so discounts use its price
      const card = mapCard({ ...product, variants: [variant], basePrice: price });

      const href = card.href || `/product/${product.slug}`;

      return {
        ...card,
        name: variant.color ? `${product.name} - ${variant.color}` : product.name,
        cardKey: `${product._id ?? product.id}-${variantId}`,
        href: `${href}${href.includes('?') ? '&' : '?'}variant=${variantId}`,
      };
    });
  });
}