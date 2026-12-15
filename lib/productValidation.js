import { NO_SIZE } from '@/lib/noSize';

// Server-side checks for the mandatory product fields: price, weight and stock.
// Each helper returns an error message string, or null when everything is fine.

// A stock value is valid when it is present, numeric and not negative.
// 0 is allowed (lists the product as out of stock).
export function isValidStock(x) {
  return x !== '' && x != null && Number.isFinite(Number(x)) && Number(x) >= 0;
}

export function validateWeight(weight) {
  return Number(weight) > 0 ? null : 'Weight (in grams) is required and must be greater than 0';
}

// Validate every variant's price and stock.
// Run this on the RAW request body, BEFORE sanitizeVariantStock (which zeroes
// per-size stock for common-stock variants).
export function validateVariants(variants, { hasSizes = true } = {}) {
  if (!Array.isArray(variants) || variants.length === 0) {
    return 'At least one variant is required';
  }

  for (let i = 0; i < variants.length; i++) {
    const v = variants[i] || {};
    const label = `Variant ${i + 1}`;

    if (!(Number(v.price) > 0)) {
      return `${label}: price is required and must be greater than 0`;
    }

    const sizes = Array.isArray(v.sizes) ? v.sizes : [];

    if (hasSizes) {
      const real = sizes.filter((s) => s && s.size && s.size !== NO_SIZE);
      if (real.length === 0) return `${label}: at least one size is required`;

      if (v.stockMode === 'common') {
        if (!isValidStock(v.commonStock)) return `${label}: common stock is required`;
      } else {
        const bad = real.find((s) => !isValidStock(s.stock));
        if (bad) return `${label}: stock is required for size "${bad.size}"`;
      }
    } else {
      if (!sizes[0] || !isValidStock(sizes[0].stock)) return `${label}: stock is required`;
    }
  }

  return null;
}