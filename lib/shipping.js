// lib/shipping.js  (FULL FILE)
// Single source of truth for shipping.
// Used by:
//   - POST /api/admin/settings   (checkout page shipping estimate)
//   - buildOrderItemsAndTotals   (amount charged through Razorpay / stored on the order)
//   - Admin settings page        (price preview)
//
// Rules:
//   0. If the customer's state has a rule with enabled === false -> not deliverable.
//   1. Price chart = the state's own chart if it has one, else the "other states" chart.
//        weightSlabs[0] = price for 0–1 kg, weightSlabs[1] = price for 1–2 kg, ...
//        Above the last row, every extra kg (or part of it) adds `extraPerKg`.
//   2. Weight = totalWeightGrams (paid items only) when > 0, else qty x weightPerPiece.
//      Rounded UP to whole kg, minimum 1 kg.
//   3. Old settings with no chart saved yet: ₹/kg, else the flat charge.
//   4. Free if:
//        - allItemsFree (every product in the cart has free shipping for this state), OR
//        - effective freeShippingAbove > 0 and subtotal >= it.

const norm = (s) => String(s || '').trim().toLowerCase();
const has = (v) => v !== null && v !== undefined && v !== '';

export function findStateRule(settings, state) {
  if (!state) return null;
  const target = norm(state);
  return (settings?.stateShipping || []).find((r) => norm(r.state) === target) || null;
}

// Price for a whole number of kg from a chart.
export function slabCharge(slabs, extraPerKg, kg) {
  if (!slabs?.length || kg <= 0) return 0;
  if (kg <= slabs.length) return Number(slabs[kg - 1]) || 0;
  const last = Number(slabs[slabs.length - 1]) || 0;
  return last + (kg - slabs.length) * (Number(extraPerKg) || 0);
}

export function calculateShipping(
  settings,
  { subtotal, totalQty, totalWeightGrams: weightIn, state, allItemsFree = false }
) {
  const rule = findStateRule(settings, state);

  const weightPerPiece = Number(settings?.weightPerPiece) || 0; // grams, global fallback
  const pricePerKg = has(rule?.pricePerKg) ? Number(rule.pricePerKg) : Number(settings?.pricePerKg) || 0;
  const defaultShippingCharge = has(rule?.defaultShippingCharge)
    ? Number(rule.defaultShippingCharge)
    : Number(settings?.defaultShippingCharge) || 0;
  const freeShippingAbove = has(rule?.freeShippingAbove)
    ? Number(rule.freeShippingAbove)
    : Number(settings?.freeShippingAbove) || 0;
  const qty = Number(totalQty) || 0;
  const manualWeight = Number(weightIn) || 0;

  // State switched off: no delivery, no price.
  if (rule && rule.enabled === false) {
    return {
      deliverable: false,
      shippingCost: 0,
      freeShippingAbove,
      weightPerPiece,
      pricePerKg,
      defaultShippingCharge,
      totalWeightGrams: 0,
      billableKg: 0,
      usedFallback: false,
      freeByProduct: false,
      state: rule.state,
      stateRuleApplied: true
    };
  }

  const ownChart = rule?.weightSlabs?.length > 0;
  const slabs = ownChart ? rule.weightSlabs : settings?.weightSlabs || [];
  const extraPerKg = ownChart && has(rule.extraPerKg) ? Number(rule.extraPerKg) : Number(settings?.extraPerKg) || 0;

  const totalWeightGrams = manualWeight > 0 ? manualWeight : qty * weightPerPiece;
  const hasItems = totalWeightGrams > 0 || qty > 0;
  // Unknown weight with items in the cart is charged as 1 kg.
  const billableKg = hasItems ? Math.max(1, Math.ceil(totalWeightGrams / 1000)) : 0;

  let baseCost;
  let usedFallback = false;

  if (slabs.length) {
    baseCost = slabCharge(slabs, extraPerKg, billableKg);
  } else if (pricePerKg > 0 && totalWeightGrams > 0) {
    baseCost = billableKg * pricePerKg;
  } else {
    baseCost = defaultShippingCharge;
    usedFallback = true;
  }

  const freeByThreshold = freeShippingAbove > 0 && Number(subtotal) >= freeShippingAbove;
  const isFree = allItemsFree || freeByThreshold;

  return {
    deliverable: true,
    shippingCost: isFree ? 0 : baseCost,
    freeShippingAbove,
    weightPerPiece,
    pricePerKg,
    defaultShippingCharge,
    totalWeightGrams,
    billableKg,
    usedFallback,
    freeByProduct: !!allItemsFree,
    state: rule?.state || state || '',
    stateRuleApplied: Boolean(rule)
  };
}