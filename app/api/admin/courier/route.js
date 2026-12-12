import { NextResponse } from 'next/server';
import { dbConnect } from '@/lib/mongodb';
import Order from '@/models/Order';
import { requireAdmin } from '@/lib/apiAuth';

export const GET = requireAdmin(async (req) => {
  await dbConnect();
  const q = new URL(req.url).searchParams;
  const query = { 'courier.charge': { $gt: 0 } };
  const range = {};
  if (q.get('from')) range.$gte = new Date(`${q.get('from')}T00:00:00+05:30`);
  if (q.get('to')) range.$lte = new Date(`${q.get('to')}T23:59:59.999+05:30`);
  if (Object.keys(range).length) query['courier.shippedAt'] = range;
  const orders = await Order.find(query).sort({ 'courier.shippedAt': -1 })
    .select('orderNumber customer.name shippingAddress.city status courier').lean();
  return NextResponse.json({ orders });
});

export const PATCH = requireAdmin(async (req) => {
  await dbConnect();
  const { ids, paid } = await req.json();
  await Order.updateMany(
    { _id: { $in: ids }, 'courier.charge': { $gt: 0 } },
    { $set: { 'courier.paid': !!paid, 'courier.paidAt': paid ? new Date() : null } }
  );
  return NextResponse.json({ ok: true });
});
