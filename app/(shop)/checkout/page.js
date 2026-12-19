'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import Script from 'next/script';
import toast from 'react-hot-toast';
import { useCart, cartKey, formatSelections } from '@/components/CartContext';
import AdminOrderButton from '@/components/AdminOrderButton';
import { formatINR } from '@/lib/utils';
import { INDIAN_STATES } from '@/lib/indianStates';

// Theme: rose pink / champagne gold / maroon (keep in sync with the homepage)
const INK = '#4A211B';                     // Dark Brown: primary text
const INK_SOFT = '#8A5F58';                // muted brown: secondary text
const ROSE = '#D96B91';                    // Rose Pink: primary (Place Order, discount, radio)
const ROSE_DISABLED = '#EDB3C7';           // faded rose for the disabled Place Order button
const MAROON = '#702D24';                  // Deep Maroon: headings, total, Apply button
const MAROON_DISABLED = '#C2A29D';         // faded maroon for the disabled Apply button
const GOLD = '#D4AF37';                    // Champagne Gold: notice banner edge
const GOLD_LIGHT = '#F5E6A8';              // Light Gold: notice banner
const PAPER = '#FDF2F5';                   // Soft Pink: page background
const CARD = '#FFFFFF';                    // Pure White: inputs, summary card
const LINE = 'rgba(183, 110, 121, 0.35)';  // Rose Gold at 35%: borders / dividers
const RUST = '#B0503A';                    // kept as-is: errors need to read as warnings
const RUST_WASH = '#FBEAE6';
const FONT_SERIF = "Georgia, 'Times New Roman', serif";

const inputClass =
  'w-full text-sm outline-none transition-colors px-3.5 py-2.5 focus:border-[#D96B91]';
const inputStyle = { border: `1px solid ${LINE}`, borderRadius: '3px', color: INK, background: CARD };

const sectionHeadClass = 'text-[11px] font-medium uppercase tracking-[0.18em] mb-4';

// Default delivery state. Must match the spelling in INDIAN_STATES exactly.
const DEFAULT_STATE = 'Tamil Nadu';

// Mobile number: exactly 10 digits, no spaces, no +91, no other characters
const PHONE_RE = /^\d{10}$/;

// Keeps only digits, max 10. Used while typing.
const cleanPhone = (v) => String(v || '').replace(/\D/g, '').slice(0, 10);

// Pincode: exactly 6 digits
const PIN_RE = /^\d{6}$/;
const cleanPin = (v) => String(v || '').replace(/\D/g, '').slice(0, 6);

// Used on paste: "+91 98765 43210", "091234 56789", "98765-43210" all become 10 digits.
function phoneFromPaste(text) {
  let digits = String(text || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2); // +91 / 91 prefix
  else if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1); // leading 0
  return digits.slice(0, 10);
}

function SSRKInput({ placeholder, type = 'text', value, onChange, autoComplete, inputMode, maxLength, onPaste, onBlur, invalid }) {
  return (
    <input
      type={type}
      placeholder={placeholder}
      autoComplete={autoComplete}
      inputMode={inputMode}
      maxLength={maxLength}
      value={value}
      onChange={onChange}
      onPaste={onPaste}
      onBlur={onBlur}
      aria-invalid={invalid || undefined}
      className={inputClass}
      style={invalid ? { ...inputStyle, borderColor: RUST } : inputStyle}
    />
  );
}

// Same line shape for the stock check and the order APIs, so the server sees
// exactly what is in the cart (options + price source included).
function toApiLine(i) {
  return {
    productId: i.productId,
    variantId: i.variantId,
    size: i.size,
    qty: i.qty,
    sleeveType: i.sleeveType || '',
    zipType: i.zipType || '',
    // Admin-defined option groups: [{ group, choice }]
    customSelections: i.customSelections || [],
    pantOption: i.pantOption,
    shawlOption: i.shawlOption,
    // 'discount' only for lines added from the Discounts section; the server
    // re-checks the discount is live and prices it itself.
    priceSource: i.priceSource === 'discount' ? 'discount' : 'regular',
    isCombo: i.isCombo || false,
    comboId: i.comboId,
    // Color-pack: server uses packSize + colors to verify pieces, stock and price.
    ...(i.packDetails ? { packDetails: i.packDetails } : {}),
  };
}

export default function CheckoutPage() {
  const { items, subtotal, totalPieces, clearCart, updateQty, removeItem, setItemStock } = useCart();
  const router = useRouter();
  const [form, setForm] = useState({
    name: '', phone: '', email: '',
    line1: '', line2: '', city: '', state: DEFAULT_STATE, pincode: '', landmark: ''
  });
  const [phoneTouched, setPhoneTouched] = useState(false);
  const [pinTouched, setPinTouched] = useState(false);

  // Coupon: `coupon` is what the user types, `appliedCoupon` is only set
  // after the server confirms the code is valid.
  const [coupon, setCoupon] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState('');
  const [applyingCoupon, setApplyingCoupon] = useState(false);
  const [discount, setDiscount] = useState(0);

  const [paymentMethod, setPaymentMethod] = useState('razorpay');
  const [submitting, setSubmitting] = useState(false);
  const [checkingStock, setCheckingStock] = useState(false);

  const [shipping, setShipping] = useState(null);
  const [shippingLoading, setShippingLoading] = useState(false);
  const [deliverable, setDeliverable] = useState(true);

  const discountedSubtotal = subtotal - discount;
  const total = shipping !== null ? Math.round(discountedSubtotal + shipping) : null;

  // Physical pieces across the cart (fallback weight only).
  const totalQty = totalPieces;

  // Lines sent to the shipping API. The server looks up each product's / combo's
  // weight from the database, so only identifiers + quantities are sent.
  const shippingItems = useMemo(
    () =>
      items.map((i) => ({
        productId: i.productId,
        comboId: i.comboId,
        isCombo: i.isCombo || false,
        qty: i.qty,
        packDetails: i.packDetails,
      })),
    [items]
  );

  const fetchShipping = useCallback(async () => {
    setShippingLoading(true);
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subtotal: discountedSubtotal,
          totalQty,
          state: form.state,
          items: shippingItems
        })
      });
      const data = await res.json();
      if (res.ok) {
        setShipping(data.shippingCost);
        setDeliverable(data.deliverable !== false);
      } else {
        toast.error(data.error || 'Could not calculate shipping');
      }
    } catch {
      toast.error('Could not calculate shipping');
    } finally {
      setShippingLoading(false);
    }
  }, [discountedSubtotal, totalQty, form.state, shippingItems]);

  useEffect(() => { fetchShipping(); }, [fetchShipping]);

  function update(field, value) { setForm((f) => ({ ...f, [field]: value })); }

  async function applyCoupon(codeArg) {
    const code = (typeof codeArg === 'string' ? codeArg : coupon).trim();
    if (!code) { toast.error('Enter a coupon code'); return; }

    setApplyingCoupon(true);
    try {
      const res = await fetch('/api/coupons/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, subtotal })
      });
      const data = await res.json();
      if (data.valid) {
        setDiscount(data.discount);
        setAppliedCoupon(code.toUpperCase());
        setCoupon(code.toUpperCase());
        toast.success(data.message);
      } else {
        setDiscount(0);
        setAppliedCoupon('');
        toast.error(data.message || 'Invalid coupon');
      }
    } catch {
      toast.error('Could not apply coupon, please try again');
    } finally {
      setApplyingCoupon(false);
    }
  }

  function removeCoupon() {
    setDiscount(0);
    setAppliedCoupon('');
    setCoupon('');
  }

  // If the cart changes after a coupon is applied, re-check it so the
  // discount never goes stale (min order value, percent amount, etc.).
  useEffect(() => {
    if (appliedCoupon) applyCoupon(appliedCoupon);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subtotal]);

  // Shows a server order error. Missing-option errors get a clear next step,
  // because the fix is on the cart line, not on this page.
  function showOrderError(message, fallback) {
    const msg = message || fallback;
    if (/please select/i.test(msg)) {
      toast.error(`${msg}. Remove this item from your cart and add it again with all options chosen.`, { duration: 7000 });
    } else {
      toast.error(msg, { duration: 5000 });
    }
  }

  async function validateStockBeforeOrder() {
    setCheckingStock(true);
    try {
      const res = await fetch('/api/cart/validate-stock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: items.map((i) => ({
            ...toApiLine(i),
            name: i.name,
            packKey: i.packKey,
          })),
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        toast.error(data.error || 'Could not verify stock, please try again');
        return false;
      }

      if (data.valid) return true;

      data.issues.forEach((issue) => {
        // Find the exact cart line this issue is about. Prefer an exact key match;
        // otherwise match on ids (the server may not echo options back).
        const exact = items.find((i) => cartKey(i) === cartKey(issue));
        const loose = items.find(
          (i) =>
            (i.productId || '') === (issue.productId || '') &&
            (i.variantId || '') === (issue.variantId || '') &&
            (i.size || '') === (issue.size || '') &&
            (i.comboId || '') === (issue.comboId || '') &&
            (i.packKey || '') === (issue.packKey || '')
        );
        const key = cartKey(exact || loose || issue);

        if (issue.reason === 'unavailable' || issue.reason === 'out_of_stock') {
          toast.error(`${issue.name || 'An item'} is out of stock and was removed from your cart`);
          removeItem(key);
        } else if (issue.reason === 'insufficient_stock') {
          toast.error(`Only ${issue.availableStock} left of ${issue.name || 'an item'} — quantity adjusted`);
          updateQty(key, issue.availableStock);
          setItemStock(key, issue.availableStock);
        } else if (issue.reason === 'options_required') {
          // Usually an old cart line saved before options existed (or options the admin changed).
          toast.error(
            `${issue.name || 'An item'} needs its options selected (like sleeve type). It was removed from your cart. Please add it again.`,
            { duration: 7000 }
          );
          removeItem(key);
        } else if (issue.reason === 'discount_ended') {
          toast.error(
            `The offer on ${issue.name || 'an item'} has ended. It was removed from your cart. Please add it again at the current price.`,
            { duration: 6000 }
          );
          removeItem(key);
        }
      });

      return false;
    } catch {
      toast.error('Could not verify stock, please try again');
      return false;
    } finally {
      setCheckingStock(false);
    }
  }

  async function placeOrder() {
    if (submitting) return; // guard against double taps
    if (!form.name || !form.phone || !form.line1 || !form.city || !form.state || !form.pincode) {
      toast.error('Please fill all required fields'); return;
    }
    if (!PHONE_RE.test(form.phone)) {
      setPhoneTouched(true);
      toast.error('Enter a valid 10-digit mobile number (no spaces or +91)'); return;
    }
    if (!PIN_RE.test(form.pincode)) {
      setPinTouched(true);
      toast.error('Enter a valid 6-digit pincode'); return;
    }
    if (!deliverable) { toast.error(`Sorry, we don't deliver to ${form.state} yet`); return; }
    if (items.length === 0) { toast.error('Your cart is empty'); return; }
    if (shipping === null) { toast.error('Shipping is still being calculated, please wait'); return; }

    setSubmitting(true);

    const stockOk = await validateStockBeforeOrder();
    if (!stockOk) {
      setSubmitting(false);
      return;
    }

    const orderItems = items.map(toApiLine);

    try {
      if (paymentMethod === 'razorpay') {
        if (typeof window === 'undefined' || !window.Razorpay) {
          toast.error('Payment window is still loading. Please try again in a moment.');
          setSubmitting(false);
          return;
        }

        // Server recomputes the total (shipping from DB-derived weights
        // and the delivery state) and stashes the order payload so the
        // webhook can create the order even if this tab closes early.
        // `expectedTotal` is only a safety check: on mismatch the server
        // answers 409 and the Razorpay popup never opens.
        const orderRes = await fetch('/api/payment/create-order', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            items: orderItems,
            customer: { name: form.name, phone: form.phone, email: form.email },
            shippingAddress: form,
            couponCode: appliedCoupon,
            expectedTotal: total
          })
        });
        const orderData = await orderRes.json();
        if (!orderRes.ok) {
          showOrderError(orderData.error, 'Payment gateway error');
          if (orderRes.status === 409) fetchShipping();
          setSubmitting(false);
          return;
        }

        const rzp = new window.Razorpay({
          key: orderData.keyId,
          amount: orderData.order.amount,
          currency: 'INR',
          name: 'Mithraa Enterprises',
          order_id: orderData.order.id,
          prefill: { name: form.name, contact: form.phone, email: form.email },
          // Razorpay popup header / button color: matches the site's Rose Pink
          theme: { color: ROSE },
          handler: async function (response) {
            // Fast path — if this fails or never runs, the webhook creates
            // the same order server-side. /api/orders is idempotent on
            // razorpayOrderId, so this is always safe to call.
            try {
              const finalRes = await fetch('/api/orders', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  items: orderItems,
                  customer: { name: form.name, phone: form.phone, email: form.email },
                  shippingAddress: form,
                  couponCode: appliedCoupon,
                  paymentMethod: 'razorpay',
                  razorpayOrderId: response.razorpay_order_id,
                  razorpayPaymentId: response.razorpay_payment_id,
                  razorpaySignature: response.razorpay_signature
                })
              });
              const finalData = await finalRes.json();
              if (finalRes.ok) {
                clearCart();
                router.push(`/order-success/${finalData.order._id}`);
                return;
              }
            } catch {
              // fall through to the "payment received" message below
            } finally {
              setSubmitting(false);
            }

            // Money was taken but the fast path failed: the webhook still creates the order.
            toast.error(
              `Payment received — confirming your order. If it doesn't appear shortly, contact support with payment ID ${response.razorpay_payment_id}.`,
              { duration: 8000 }
            );
            clearCart();
            router.push('/');
          },
          modal: { ondismiss: () => setSubmitting(false) }
        });

        rzp.on?.('payment.failed', (resp) => {
          toast.error(resp?.error?.description || 'Payment failed. Please try again.');
          setSubmitting(false);
        });

        rzp.open();
      } else {
        const res = await fetch('/api/orders', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            items: orderItems,
            customer: { name: form.name, phone: form.phone, email: form.email },
            shippingAddress: form,
            couponCode: appliedCoupon,
            paymentMethod: 'cod'
          })
        });
        const data = await res.json();
        if (res.ok) { clearCart(); router.push(`/order-success/${data.order._id}`); }
        else { showOrderError(data.error, 'Could not place order'); }
        setSubmitting(false);
      }
    } catch {
      toast.error('Something went wrong. Please try again.');
      setSubmitting(false);
    }
  }

  // Used by the "Place Order (Admin)" button: checks the form and the stock,
  // then hands the order data to AdminOrderButton, which asks for the password.
  async function prepareAdminOrder() {
    if (!form.name || !form.phone || !form.line1 || !form.city || !form.state || !form.pincode) {
      toast.error('Please fill all required fields'); return null;
    }
    if (!PHONE_RE.test(form.phone)) {
      setPhoneTouched(true);
      toast.error('Enter a valid 10-digit mobile number (no spaces or +91)'); return null;
    }
    if (!PIN_RE.test(form.pincode)) {
      setPinTouched(true);
      toast.error('Enter a valid 6-digit pincode'); return null;
    }
    if (!deliverable) { toast.error(`Sorry, we don't deliver to ${form.state} yet`); return null; }
    if (items.length === 0) { toast.error('Your cart is empty'); return null; }
    if (shipping === null) { toast.error('Shipping is still being calculated, please wait'); return null; }
    if (!(await validateStockBeforeOrder())) return null;

    return {
      items: items.map(toApiLine),
      customer: { name: form.name, phone: form.phone, email: form.email },
      shippingAddress: form,
      couponCode: appliedCoupon,
    };
  }

  const placeOrderDisabled =
    submitting || shippingLoading || checkingStock || applyingCoupon || shipping === null || !deliverable;

  const applyDisabled = applyingCoupon || !coupon.trim();

  // Show the phone error once the customer has left the field (or tried to order)
  const phoneInvalid = phoneTouched && form.phone.length > 0 && !PHONE_RE.test(form.phone);
  const pinInvalid = pinTouched && form.pincode.length > 0 && !PIN_RE.test(form.pincode);

  return (
    <div style={{ background: PAPER }}>
      <div className="max-w-4xl mx-auto px-5 sm:px-8 py-8 sm:py-14">
        <Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="afterInteractive" />

        <h1 className="text-[24px] sm:text-[28px] mb-7" style={{ fontFamily: FONT_SERIF, color: MAROON }}>
          Checkout
        </h1>

        {/* Parcel opening video notice: always shown above the form */}
        <div
          className="text-xs sm:text-sm py-3 px-4 mb-6 leading-relaxed"
          style={{ background: GOLD_LIGHT, color: INK, borderLeft: `3px solid ${GOLD}`, borderRadius: '3px' }}
        >
          <p className="font-semibold" style={{ color: MAROON }}>
            📹 360° PARCEL OPENING VIDEO IS MANDATORY FOR ANY COMPLAINT.
          </p>
          <p className="mt-1">
            Without a proper uncut opening video, NO complaints will be accepted.
          </p>
        </div>

        {!deliverable && form.state && (
          <div
            className="text-xs py-2.5 px-4 mb-6"
            style={{ background: RUST_WASH, color: RUST, borderRadius: '3px' }}
          >
            Sorry, we don&apos;t deliver to <strong>{form.state}</strong> yet. Please choose another state.
          </div>
        )}

        <div className="flex flex-col gap-8 sm:grid sm:grid-cols-2 sm:gap-12">

          <div>
            <p className={sectionHeadClass} style={{ color: MAROON }}>Shipping Details</p>
            <div className="space-y-3">
              <SSRKInput placeholder="Full Name *" autoComplete="name" value={form.name} onChange={(e) => update('name', e.target.value)} />
              <div>
                <SSRKInput
                  placeholder="Mobile Number * (10 digits)"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  maxLength={10}
                  value={form.phone}
                  invalid={phoneInvalid}
                  onChange={(e) => update('phone', cleanPhone(e.target.value))}
                  onPaste={(e) => {
                    e.preventDefault();
                    update('phone', phoneFromPaste(e.clipboardData.getData('text')));
                  }}
                  onBlur={() => setPhoneTouched(true)}
                />
                {phoneInvalid && (
                  <p role="alert" className="text-xs mt-1" style={{ color: RUST }}>
                    Enter a 10-digit mobile number, without spaces or +91.
                  </p>
                )}
              </div>
              <SSRKInput placeholder="Email (optional)" type="email" autoComplete="email" value={form.email} onChange={(e) => update('email', e.target.value)} />
              <SSRKInput placeholder="Address Line 1 *" autoComplete="address-line1" value={form.line1} onChange={(e) => update('line1', e.target.value)} />
              <SSRKInput placeholder="Address Line 2" autoComplete="address-line2" value={form.line2} onChange={(e) => update('line2', e.target.value)} />
              <div className="grid grid-cols-2 gap-3">
                <input
                  placeholder="City *"
                  autoComplete="address-level2"
                  value={form.city}
                  onChange={(e) => update('city', e.target.value)}
                  className={inputClass}
                  style={inputStyle}
                />
                <select
                  autoComplete="address-level1"
                  value={form.state}
                  onChange={(e) => update('state', e.target.value)}
                  className={inputClass}
                  style={{ ...inputStyle, color: form.state ? INK : INK_SOFT }}
                >
                  <option value="">State *</option>
                  {INDIAN_STATES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <input
                    placeholder="Pincode * (6 digits)"
                    inputMode="numeric"
                    maxLength={6}
                    autoComplete="postal-code"
                    value={form.pincode}
                    onChange={(e) => update('pincode', cleanPin(e.target.value))}
                    onPaste={(e) => {
                      e.preventDefault();
                      update('pincode', cleanPin(e.clipboardData.getData('text')));
                    }}
                    onBlur={() => setPinTouched(true)}
                    aria-invalid={pinInvalid || undefined}
                    className={inputClass}
                    style={pinInvalid ? { ...inputStyle, borderColor: RUST } : inputStyle}
                  />
                  {pinInvalid && (
                    <p role="alert" className="text-xs mt-1" style={{ color: RUST }}>
                      Pincode must be exactly 6 digits.
                    </p>
                  )}
                </div>
                <input
                  placeholder="Landmark"
                  value={form.landmark}
                  onChange={(e) => update('landmark', e.target.value)}
                  className={inputClass}
                  style={inputStyle}
                />
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-8">

            <div
              className="p-5"
              style={{ background: CARD, border: `1px solid ${LINE}`, borderRadius: '4px' }}
            >
              <p className={sectionHeadClass} style={{ color: MAROON }}>Order Summary</p>

              <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                {items.map((i) => {
                  const selText = formatSelections(i);
                  return (
                    <div key={cartKey(i)} className="flex justify-between text-sm py-1 gap-2" style={{ color: INK_SOFT }}>
                      <span className="min-w-0">
                        <span className="block truncate">
                          {i.name} ({[i.color, i.packDetails ? '' : i.size, i.sleeveType, i.zipType].filter(Boolean).join('/')}) ×{i.qty}
                          {i.isCombo && i.pieces > 1 ? ` · ${i.qty * i.pieces} pcs` : ''}
                        </span>
                        {selText && (
                          <span className="block text-xs truncate" style={{ opacity: 0.85 }}>{selText}</span>
                        )}
                      </span>
                      <span className="shrink-0" style={{ color: INK }}>{formatINR(i.price * i.qty)}</span>
                    </div>
                  );
                })}
              </div>

              {/* Coupon: user types the code, then applies it */}
              {/* <div className="mt-4">
                <div className="flex gap-2">
                  <input
                    placeholder="Coupon code"
                    value={coupon}
                    disabled={Boolean(appliedCoupon) || applyingCoupon}
                    onChange={(e) => setCoupon(e.target.value.toUpperCase())}
                    onKeyDown={(e) => e.key === 'Enter' && !appliedCoupon && applyCoupon()}
                    autoCapitalize="characters"
                    className={`${inputClass} flex-1 uppercase`}
                    style={{ ...inputStyle, opacity: appliedCoupon ? 0.7 : 1 }}
                  />
                  {appliedCoupon ? (
                    <button
                      type="button"
                      onClick={removeCoupon}
                      className="px-4 text-sm shrink-0 transition-colors hover:bg-[#F8DDE6]"
                      style={{ border: `1px solid ${LINE}`, color: INK_SOFT, background: CARD, borderRadius: '3px' }}
                    >
                      Remove
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => applyCoupon()}
                      disabled={applyDisabled}
                      className="px-4 text-sm font-medium shrink-0 transition-colors enabled:hover:bg-[#F8DDE6] disabled:cursor-not-allowed"
                      style={{
                        border: `1px solid ${applyDisabled ? MAROON_DISABLED : MAROON}`,
                        color: applyDisabled ? MAROON_DISABLED : MAROON,
                        background: CARD,
                        borderRadius: '3px',
                      }}
                    >
                      {applyingCoupon ? 'Applying…' : 'Apply'}
                    </button>
                  )}
                </div>
                {appliedCoupon && (
                  <p className="text-xs mt-1.5 font-medium" style={{ color: ROSE }}>
                    {appliedCoupon} applied. You saved {formatINR(discount)}
                  </p>
                )}
              </div> */}

              <div style={{ height: '1px', background: LINE }} className="my-4" />

              <div className="space-y-1.5 text-sm">
                <div className="flex justify-between" style={{ color: INK_SOFT }}>
                  <span>Subtotal</span>
                  <span>{formatINR(subtotal)}</span>
                </div>
                {discount > 0 && (
                  <div className="flex justify-between" style={{ color: ROSE }}>
                    <span>Discount{appliedCoupon ? ` (${appliedCoupon})` : ''}</span>
                    <span>−{formatINR(discount)}</span>
                  </div>
                )}
                <div className="flex justify-between" style={{ color: INK_SOFT }}>
                  <span>Shipping</span>
                  <span>
                    {!deliverable
                      ? <span style={{ color: RUST }}>Not available for {form.state}</span>
                      : shippingLoading
                        ? <span style={{ color: INK_SOFT, opacity: 0.6 }}>Calculating…</span>
                        : shipping === 0
                          ? <span className="font-medium" style={{ color: ROSE }}>Free</span>
                          : shipping !== null
                            ? formatINR(shipping)
                            : <span style={{ color: INK_SOFT, opacity: 0.6 }}>—</span>
                    }
                  </span>
                </div>
              </div>

              <div className="flex justify-between mt-3 pt-3 text-base" style={{ borderTop: `1px solid ${LINE}` }}>
                <span style={{ color: INK }}>Total</span>
                <span className="font-semibold" style={{ color: MAROON, fontFamily: FONT_SERIF }}>
                  {deliverable && total !== null ? formatINR(total) : '—'}
                </span>
              </div>
            </div>

            <div>
              <p className={sectionHeadClass} style={{ color: MAROON }}>Payment Method</p>
              <label className="flex items-center gap-3 text-sm cursor-pointer" style={{ color: INK }}>
                <input
                  type="radio"
                  checked={paymentMethod === 'razorpay'}
                  onChange={() => setPaymentMethod('razorpay')}
                  className="w-4 h-4"
                  style={{ accentColor: ROSE }}
                />
                Pay Online (Cards / UPI / Netbanking)
              </label>
            </div>

            <div className="flex flex-col gap-3">
              <button
                onClick={placeOrder}
                disabled={placeOrderDisabled}
                className="w-full py-3.5 text-sm font-semibold transition-colors enabled:hover:!bg-[#C77A91] disabled:cursor-not-allowed"
                style={{
                  background: placeOrderDisabled ? ROSE_DISABLED : ROSE,
                  color: CARD,
                  borderRadius: '4px',
                }}
              >
                {submitting
                  ? (checkingStock ? 'Checking stock…' : 'Placing Order…')
                  : !deliverable
                    ? 'Not deliverable to this state'
                    : shippingLoading
                      ? 'Calculating shipping…'
                      : total !== null
                        ? `Place Order — ${formatINR(total)}`
                        : 'Place Order'
                }
              </button>

              {/* Admin only: asks for the admin password, then places the order without online payment */}
              <AdminOrderButton
                disabled={placeOrderDisabled}
                prepare={prepareAdminOrder}
                onPlaced={(order) => {
                  clearCart();
                  router.push(`/order-success/${order._id}`);
                }}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}