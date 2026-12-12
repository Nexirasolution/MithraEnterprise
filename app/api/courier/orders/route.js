import { NextResponse } from 'next/server';
import { dbConnect } from '@/lib/mongodb';
import Order from '@/models/Order';
import '@/models/Product';
import { getCourier } from '@/lib/courier';

const deny = () => NextResponse.json({ error: 'Please sign in' }, { status: 401 });
const OPEN = ['placed', 'confirmed', 'packed'];
const PAYABLE = [{ paymentStatus: 'paid' }, { paymentMethod: 'cod' }];

export async function GET(req) {
  const me = getCourier(req);
  if (!me) return deny();
  await dbConnect();
  const q = new URL(req.url).searchParams;
  const shipped = q.get('tab') === 'shipped';
  const date = q.get('date');
  const query = shipped ? { 'courier.by': me.email } : { status: { $in: OPEN }, $or: PAYABLE };
  if (date) {
    const start = new Date(`${date}T00:00:00+05:30`);
    query[shipped ? 'courier.shippedAt' : 'createdAt'] = { $gte: start, $lt: new Date(+start + 86400000) };
  }
  const orders = await Order.find(query).sort({ createdAt: -1 }).limit(200)
    .populate('items.product', 'weight').lean();

  // Send only what the courier needs: no prices, no email.
  return NextResponse.json({
    name: me.name,
    from: {
      name: process.env.STORE_FROM_NAME || 'Mithraa Enterprises',
      address: process.env.STORE_FROM_ADDRESS || '',
      phone: process.env.STORE_FROM_PHONE || ''
    },
    orders: orders.map((o) => {
      let grams = 0, pieces = 0, missing = false;
      for (const i of o.items) {
        const n = (i.qty || 0) * (i.packDetails?.packSize || 1);
        pieces += n;
        if (i.product?.weight) grams += i.product.weight * n;
        else missing = true;
      }
      return {
        id: String(o._id), orderNumber: o.orderNumber, date: o.createdAt, customer: o.customer?.name,
        phone: o.customer?.phone, to: o.shippingAddress, grams, pieces, missing,
        cod: o.paymentMethod === 'cod' ? o.total : 0,
        trackingId: o.courier?.trackingId || '', charge: o.courier?.charge ?? '', paid: !!o.courier?.paid
      };
    })
  });
}

export async function POST(req) {
  const me = getCourier(req);
  if (!me) return deny();
  await dbConnect();
  const { id, charge, trackingId } = await req.json();
  const price = Number(charge);
  const tracking = String(trackingId || '').trim();
  if (!tracking || !(price > 0)) {
    return NextResponse.json({ error: 'Enter a price and tracking number' }, { status: 400 });
  }
  const set = { 'courier.partner': me.name, 'courier.trackingId': tracking, 'courier.awbNumber': tracking, 'courier.charge': price };
  // Atomic: two partners cannot claim the same order.
  const order =
    (await Order.findOneAndUpdate(
      { _id: id, status: { $in: OPEN }, $or: PAYABLE },
      { $set: { ...set, status: 'shipped', 'courier.by': me.email, 'courier.shippedAt': new Date() } }
    )) ||
    // Corrections to your own entry, until the admin marks it paid.
    (await Order.findOneAndUpdate({ _id: id, 'courier.by': me.email, 'courier.paid': { $ne: true } }, { $set: set }));
  if (!order) return NextResponse.json({ error: 'This order can no longer be updated' }, { status: 409 });
  return NextResponse.json({ ok: true });
}
