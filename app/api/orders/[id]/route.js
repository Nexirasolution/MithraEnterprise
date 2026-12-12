import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { dbConnect } from '@/lib/mongodb';
import Order from '@/models/Order';
import { requireAdmin } from '@/lib/apiAuth';

const notFound = () => NextResponse.json({ error: 'Order not found' }, { status: 404 });

// Public: track/view a single order. Courier costs are hidden.
export async function GET(req, { params }) {
  await dbConnect();
  const filter = mongoose.isValidObjectId(params.id) ? { _id: params.id } : { orderNumber: params.id };
  const order = await Order.findOne(filter).select('-courier.charge -courier.paid -courier.paidAt -courier.by');
  return order ? NextResponse.json({ order }) : notFound();
}

export const PUT = requireAdmin(async (req, { params }) => {
  await dbConnect();
  const { courier, ...update } = await req.json();
  // Update courier fields one by one so the price and payment status are not wiped.
  for (const [key, value] of Object.entries(courier || {})) {
    if (['partner', 'trackingId', 'awbNumber'].includes(key)) update[`courier.${key}`] = value;
  }
  const order = await Order.findByIdAndUpdate(params.id, update, { new: true });
  return order ? NextResponse.json({ order }) : notFound();
});
