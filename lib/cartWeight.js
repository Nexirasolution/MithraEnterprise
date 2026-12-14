// lib/cartWeight.js  (FULL FILE)
import Product from '@/models/Product';
import Combo from '@/models/Combo';
import { productWeight, comboWeightGrams } from '@/lib/weight';
import { isFreeShippingFor } from '@/lib/freeShipping';

// Computes cart weights from the DATABASE (never trust client weights).
// Products AND combos use the same rule:
//   manual weight if set (> 0), else pieces x global weightPerPiece.
//
// Two weights are returned:
//   totalGrams — SHIPPABLE (billable) weight. Lines with free shipping for the
//                customer's `state` add nothing to it. This applies to products
//                AND combos (multi-product bundles and color packs).
//   cartGrams  — FULL weight of everything in the cart, free shipping or not.
//                Only for showing to the customer.
//
// items: cart lines { productId, comboId, isCombo, qty, packDetails }
// weightPerPiece: global fallback (grams) from Settings
// state: customer's delivery state ('' if not chosen yet)
//
// Returns { totalGrams, cartGrams, totalPieces, usedFallback, allFree }
//   totalPieces = paid pieces only; allFree = every line ships free.
export async function computeCartWeight(items = [], weightPerPiece = 0, state = '') {
  const isComboLine = (i) => i.isCombo || i.comboId;

  const productIds = [
    ...new Set(items.filter((i) => !isComboLine(i) && i.productId).map((i) => String(i.productId))),
  ];
  const comboIds = [
    ...new Set(items.filter((i) => isComboLine(i) && i.comboId).map((i) => String(i.comboId))),
  ];

  const [products, combos] = await Promise.all([
    productIds.length
      ? Product.find({ _id: { $in: productIds } }).select('weight freeShipping freeShippingStates').lean()
      : [],
    comboIds.length
      ? Combo.find({ _id: { $in: comboIds } })
          // freeShipping + freeShippingStates are required for the free-shipping check
          .select('type weight pieceWeight piecesPerCombo products baseProduct freeShipping freeShippingStates')
          .populate('products.product', 'weight')
          .populate('baseProduct', 'weight')
          .lean()
      : [],
  ]);

  const productMap = new Map(products.map((p) => [String(p._id), p]));
  const comboMap = new Map(combos.map((c) => [String(c._id), c]));

  let totalGrams = 0;
  let cartGrams = 0;
  let totalPieces = 0;
  let usedFallback = false;
  let paidLines = 0;
  let countedLines = 0;

  for (const line of items) {
    const qty = Math.max(0, Number(line.qty) || 0);
    if (qty < 1) continue;
    countedLines++;

    let unitGrams = 0;
    let unitPieces = 1;
    let isFree = false;

    if (isComboLine(line)) {
      const combo = comboMap.get(String(line.comboId));
      isFree = isFreeShippingFor(combo, state);

      if (combo) {
        const packSize = Number(line.packDetails?.packSize) || 0;
        unitGrams = comboWeightGrams(combo, packSize);
        unitPieces =
          combo.type === 'color-pack'
            ? packSize || 1
            : Number(combo.piecesPerCombo) || combo.products?.length || 1;
      }
    } else {
      const product = productMap.get(String(line.productId));
      isFree = isFreeShippingFor(product, state);
      unitGrams = productWeight(product);
    }

    // No manual weight set -> fall back to pieces x global weight per piece
    const needsFallback = unitGrams <= 0;
    if (needsFallback) unitGrams = unitPieces * weightPerPiece;

    cartGrams += unitGrams * qty;

    // Free-shipping line: contributes no billable weight or paid pieces
    if (isFree) continue;

    paidLines++;
    if (needsFallback) usedFallback = true;
    totalGrams += unitGrams * qty;
    totalPieces += unitPieces * qty;
  }

  return {
    totalGrams,
    cartGrams,
    totalPieces,
    usedFallback,
    allFree: countedLines > 0 && paidLines === 0,
  };
}