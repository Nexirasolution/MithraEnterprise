export const dynamic = 'force-dynamic';
import { dbConnect } from '@/lib/mongodb';
import Order from '@/models/Order';
import Settings from '@/models/Settings';
import { formatINR } from '@/lib/utils';
import PrintButton from '@/components/PrintButton';

// Theme: rose pink / champagne gold / maroon (keep in sync with the homepage)
const INK = '#4A211B';                     // Dark Brown: primary text
const INK_SOFT = '#8A5F58';                // muted brown: secondary text
const ROSE = '#D96B91';                    // Rose Pink: discount line
const GOLD = '#D4AF37';                    // Champagne Gold: the total's divider
const PAPER = '#FDF2F5';                   // Soft Pink: page background
const CARD = '#FFFFFF';                    // Pure White: the invoice sheet
const MAROON = '#702D24';                  // Deep Maroon: store name, labels, total
const LINE = 'rgba(183, 110, 121, 0.35)';  // Rose Gold at 35%: borders / dividers
const FONT_SERIF = "Georgia, 'Times New Roman', serif";

const labelStyle = 'text-[11px] font-medium uppercase tracking-[0.18em]';
const thStyle = 'py-2.5 text-[11px] font-medium uppercase tracking-[0.1em]';

export default async function InvoicePage({ params }) {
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
        <div className="p-10 text-center text-sm" style={{ color: INK_SOFT }}>Invoice not found.</div>
      </div>
    );
  }

  const storeName = settings?.storeName || 'Mithraa Enterprises';

  return (
    <div className="py-8 sm:py-12 px-4 print:p-0" style={{ background: PAPER }}>
      <div
        className="max-w-2xl mx-auto p-8 sm:p-10 print:border-0"
        style={{ background: CARD, color: INK, border: `1px solid ${LINE}`, borderRadius: '4px' }}
      >
        <div className="flex justify-between items-start pb-5 mb-6" style={{ borderBottom: `1px solid ${LINE}` }}>
          <div>
            <h1 className="text-[22px]" style={{ fontFamily: FONT_SERIF, color: MAROON }}>
              {storeName}
            </h1>
            <p className="text-sm mt-1" style={{ color: INK_SOFT }}>{settings?.address || 'Tamil Nadu'}</p>
            {settings?.whatsapp && (
              <p className="text-sm" style={{ color: INK_SOFT }}>WhatsApp: +{settings.whatsapp}</p>
            )}
          </div>
          <div className="text-right">
            <h2 className={labelStyle} style={{ color: MAROON }}>Invoice</h2>
            <p className="text-sm mt-1.5" style={{ color: INK }}>{order.orderNumber}</p>
            <p className="text-sm" style={{ color: INK_SOFT }}>{new Date(order.createdAt).toLocaleDateString('en-IN')}</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-6 mb-8 text-sm">
          <div>
            <p className={`${labelStyle} mb-2`} style={{ color: MAROON }}>Billed To</p>
            <p style={{ color: INK }}>{order.customer?.name}</p>
            <p style={{ color: INK_SOFT }}>{order.customer?.phone}</p>
            <p style={{ color: INK_SOFT }}>
              {[order.shippingAddress?.line1, order.shippingAddress?.line2].filter(Boolean).join(', ')}
            </p>
            <p style={{ color: INK_SOFT }}>
              {order.shippingAddress?.city}, {order.shippingAddress?.state} - {order.shippingAddress?.pincode}
            </p>
          </div>
          <div>
            <p className={`${labelStyle} mb-2`} style={{ color: MAROON }}>Payment</p>
            <p style={{ color: INK_SOFT }}>
              Method: <span style={{ color: INK }}>{order.paymentMethod === 'razorpay' ? 'Online Payment' : 'Cash on Delivery'}</span>
            </p>
            <p style={{ color: INK_SOFT }}>
              Status: <span className="capitalize" style={{ color: INK }}>{order.paymentStatus}</span>
            </p>
          </div>
        </div>

        <div className="overflow-x-auto mb-8">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr style={{ borderBottom: `1px solid ${LINE}` }} className="text-left">
                <th className={thStyle} style={{ color: MAROON }}>Item</th>
                <th className={thStyle} style={{ color: MAROON }}>Color/Size</th>
                <th className={`${thStyle} text-right`} style={{ color: MAROON }}>Price</th>
                <th className={`${thStyle} text-right`} style={{ color: MAROON }}>Qty</th>
                <th className={`${thStyle} text-right`} style={{ color: MAROON }}>Total</th>
              </tr>
            </thead>
            <tbody>
              {order.items.map((item, i) => (
                <tr key={i} style={{ borderBottom: `1px solid ${LINE}` }}>
                  <td className="py-2.5 pr-3" style={{ color: INK }}>{item.name}</td>
                  <td className="py-2.5 pr-3" style={{ color: INK_SOFT }}>{item.color}/{item.size}</td>
                  <td className="py-2.5 text-right" style={{ color: INK_SOFT }}>{formatINR(item.price)}</td>
                  <td className="py-2.5 text-right" style={{ color: INK_SOFT }}>{item.qty}</td>
                  <td className="py-2.5 text-right" style={{ color: INK }}>{formatINR(item.price * item.qty)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex justify-end">
          <div className="w-56 text-sm space-y-1.5">
            <div className="flex justify-between" style={{ color: INK_SOFT }}>
              <span>Subtotal</span><span>{formatINR(order.subtotal)}</span>
            </div>
            {order.discount > 0 && (
              <div className="flex justify-between" style={{ color: ROSE }}>
                <span>Discount {order.couponCode && `(${order.couponCode})`}</span>
                <span>-{formatINR(order.discount)}</span>
              </div>
            )}
            <div className="flex justify-between" style={{ color: INK_SOFT }}>
              <span>Shipping</span><span>{order.shippingFee === 0 ? 'Free' : formatINR(order.shippingFee)}</span>
            </div>
            <div
              className="flex justify-between text-base pt-2 mt-1 font-semibold"
              style={{ color: MAROON, borderTop: `2px solid ${GOLD}`, fontFamily: FONT_SERIF }}
            >
              <span>Total</span><span>{formatINR(order.total)}</span>
            </div>
          </div>
        </div>

        <p className="text-center text-xs mt-12" style={{ color: INK_SOFT }}>
          Thank you for shopping with {storeName}
        </p>
      </div>

      <div className="max-w-2xl mx-auto mt-6 print:hidden">
        <PrintButton />
      </div>
    </div>
  );
}