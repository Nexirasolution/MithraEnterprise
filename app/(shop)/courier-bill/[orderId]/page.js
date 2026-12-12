export const dynamic = 'force-dynamic';
import { dbConnect } from '@/lib/mongodb';
import Order from '@/models/Order';
import Settings from '@/models/Settings';
import { formatINR } from '@/lib/utils';
import PrintButton from '@/components/PrintButton';

// Theme: rose pink / champagne gold / maroon (keep in sync with the homepage)
const INK = '#4A211B';                     // Dark Brown: primary text
const INK_SOFT = '#8A5F58';                // muted brown: secondary text
const BLUSH = '#F8DDE6';                   // Blush Pink: order-number chip
const GOLD_LIGHT = '#F5E6A8';              // Light Gold: COD highlight
const PAPER = '#FDF2F5';                   // Soft Pink: page background
const CARD = '#FFFFFF';                    // Pure White: the label itself
const MAROON = '#702D24';                  // Deep Maroon: title, labels, COD amount
const ROSE_GOLD = '#B76E79';               // Rose Gold: dashed cut lines
const LINE = 'rgba(183, 110, 121, 0.35)';  // Rose Gold at 35%: label border
const FONT_SERIF = "Georgia, 'Times New Roman', serif";

const labelStyle = 'text-[11px] font-medium uppercase tracking-[0.18em] mb-1.5';

export default async function CourierBillPage({ params }) {
  // Works in Next.js 14 and 15 (in 15, params is a Promise)
  const { orderId } = await params;

  await dbConnect();
  const [order, settings] = await Promise.all([
    Order.findById(orderId).lean(),
    Settings.findOne({ key: 'global' }).lean(),
  ]);

  if (!order) {
    return (
      <div className="min-h-[60vh]" style={{ background: PAPER }}>
        <div className="p-10 text-center text-sm" style={{ color: INK_SOFT }}>
          Shipping label not found.
        </div>
      </div>
    );
  }

  const isCod = order.paymentMethod === 'cod';
  const addr = order.shippingAddress || {};

  return (
    <div className="py-6 px-4 print:p-0" style={{ background: PAPER }}>
      <div
        className="max-w-md mx-auto p-7"
        style={{ background: CARD, border: `1px solid ${LINE}`, borderRadius: '4px', color: INK }}
      >
        <div
          className="flex justify-between items-center pb-4 mb-4"
          style={{ borderBottom: `1px dashed ${ROSE_GOLD}` }}
        >
          <h1 className="text-lg tracking-tight" style={{ fontFamily: FONT_SERIF, color: MAROON }}>
            Shipping Label
          </h1>
          <span
            className="text-[11px] font-mono px-2.5 py-1"
            style={{ background: BLUSH, color: MAROON, borderRadius: '2px' }}
          >
            {order.orderNumber}
          </span>
        </div>

        <p className={labelStyle} style={{ color: MAROON }}>From</p>
        <p className="text-sm" style={{ color: INK }}>{settings?.storeName || 'Mithraa Enterprises'}</p>
        <p className="text-sm" style={{ color: INK_SOFT }}>{settings?.address || 'Tamil Nadu'}</p>

        <p className={`${labelStyle} mt-5`} style={{ color: MAROON }}>To</p>
        <p className="text-sm font-medium" style={{ color: INK }}>{order.customer?.name}</p>
        <p className="text-sm" style={{ color: INK_SOFT }}>{order.customer?.phone}</p>
        <p className="text-sm" style={{ color: INK_SOFT }}>
          {[addr.line1, addr.line2].filter(Boolean).join(', ')}
        </p>
        <p className="text-sm" style={{ color: INK_SOFT }}>
          {addr.city}, {addr.state} - {addr.pincode}
        </p>
        {addr.landmark && (
          <p className="text-sm mt-0.5" style={{ color: INK_SOFT }}>
            Landmark: {addr.landmark}
          </p>
        )}

        <div className="mt-5 pt-4 text-sm space-y-2" style={{ borderTop: `1px dashed ${ROSE_GOLD}` }}>
          <div className="flex justify-between">
            <span style={{ color: INK_SOFT }}>Items</span>
            <span style={{ color: INK }}>{order.items.length}</span>
          </div>
          <div className="flex justify-between items-center">
            <span style={{ color: INK_SOFT }}>Payment</span>
            {isCod ? (
              <span
                className="font-semibold px-2 py-0.5"
                style={{ color: MAROON, background: GOLD_LIGHT, borderRadius: '2px' }}
              >
                COD - {formatINR(order.total)}
              </span>
            ) : (
              <span style={{ color: INK }}>Prepaid</span>
            )}
          </div>
          <div className="flex justify-between">
            <span style={{ color: INK_SOFT }}>Courier Partner</span>
            <span style={{ color: INK }}>{order.courier?.partner || '—'}</span>
          </div>
          <div className="flex justify-between">
            <span style={{ color: INK_SOFT }}>AWB / Tracking No.</span>
            <span className="font-mono" style={{ color: INK }}>{order.courier?.awbNumber || '—'}</span>
          </div>
        </div>
      </div>

      <div className="max-w-md mx-auto mt-6 print:hidden">
        <PrintButton label="Print Label" />
      </div>
    </div>
  );
}