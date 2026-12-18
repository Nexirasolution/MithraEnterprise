import { NextResponse } from 'next/server';
import { dbConnect } from '@/lib/mongodb';
import Order from '@/models/Order';
import PendingOrder from '@/models/PendingOrder';
import { requireAdmin } from '@/lib/apiAuth';
import { createOrderIdempotent } from '@/lib/orderService';
import { OrderError } from '@/lib/orderCalc';

export async function POST(req) {
  try {
    await dbConnect();
    const body = await req.json();

    // This public route is for paid Razorpay orders only. Without this check,
    // anyone could send paymentMethod "cod" and create an unpaid order.
    // Admin orders go through /api/orders/admin (password protected).
    if (body.paymentMethod !== 'razorpay' || !body.razorpayOrderId) {
      return NextResponse.json({ error: 'Invalid payment method' }, { status: 400 });
    }

    const { order, created } = await createOrderIdempotent(body);

    // Clean up the pending record either way — if the webhook already
    // consumed it, this is a harmless no-op.
    if (body.razorpayOrderId) {
      await PendingOrder.deleteOne({ razorpayOrderId: body.razorpayOrderId });
    }

    return NextResponse.json({ order }, { status: created ? 201 : 200 });
  } catch (err) {
    if (err instanceof OrderError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    console.error('Order creation failed:', err);
    return NextResponse.json(
      { error: 'Could not create order. If you were charged, contact support with your payment ID.' },
      { status: 500 }
    );
  }
}

// Escape user input before using it inside a RegExp
function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export const GET = requireAdmin(async (req) => {
  await dbConnect();
  const { searchParams } = new URL(req.url);
  const status = searchParams.get('status');
  const search = searchParams.get('search');

  const query = {};
  if (status) query.status = status;
  if (search) {
    const safe = escapeRegex(search.trim());
    query.$or = [
      { orderNumber: { $regex: safe, $options: 'i' } },
      { 'customer.name': { $regex: safe, $options: 'i' } },
      { 'customer.phone': { $regex: safe, $options: 'i' } },
    ];
  }

  // `limit=all` returns every matching order (no pagination)
  const limitParam = searchParams.get('limit');
  const fetchAll = limitParam === 'all';
  const page = Math.max(1, Number(searchParams.get('page')) || 1);
  const limit = fetchAll ? 0 : Math.max(1, Number(limitParam) || 20);

  let cursor = Order.find(query).sort({ createdAt: -1 });
  if (!fetchAll) cursor = cursor.skip((page - 1) * limit).limit(limit);

  const [orders, total] = await Promise.all([
    cursor.lean(),
    Order.countDocuments(query),
  ]);

  return NextResponse.json({
    orders,
    total,
    page: fetchAll ? 1 : page,
    pages: fetchAll ? 1 : Math.ceil(total / limit),
  });
});
