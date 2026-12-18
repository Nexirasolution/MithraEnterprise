export const dynamic = 'force-dynamic';

import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { dbConnect } from '@/lib/mongodb';
import Order from '@/models/Order';
import { createOrderIdempotent } from '@/lib/orderService';
import { OrderError } from '@/lib/orderCalc';

// Simple guard against password guessing: 5 wrong tries per IP in 15 minutes.
// (Kept in memory, so it resets when the server restarts.)
const attempts = new Map();
const WINDOW = 15 * 60 * 1000;

const hash = (v) => crypto.createHash('sha256').update(String(v)).digest();

export async function POST(req) {
  try {
    const secret = process.env.ADMIN_ORDER_PASSWORD;
    if (!secret) {
      return NextResponse.json({ error: 'ADMIN_ORDER_PASSWORD is not set on the server' }, { status: 500 });
    }

    const ip = (req.headers.get('x-forwarded-for') || 'unknown').split(',')[0].trim();
    let entry = attempts.get(ip);
    if (!entry || Date.now() - entry.start > WINDOW) entry = { count: 0, start: Date.now() };
    if (entry.count >= 5) {
      return NextResponse.json({ error: 'Too many wrong attempts. Try again in 15 minutes.' }, { status: 429 });
    }

    const body = await req.json();
    if (!crypto.timingSafeEqual(hash(body.password || ''), hash(secret))) {
      attempts.set(ip, { ...entry, count: entry.count + 1 });
      return NextResponse.json({ error: 'Wrong admin password' }, { status: 401 });
    }
    attempts.delete(ip);

    await dbConnect();
    // Only pass the fields an order needs
    const { order } = await createOrderIdempotent({
      items: body.items,
      customer: body.customer,
      shippingAddress: body.shippingAddress,
      couponCode: body.couponCode,
      paymentMethod: 'cod',
    });

    // Mark it as an admin order, with payment collected by you
    const saved = await Order.findByIdAndUpdate(
      order._id,
      { paymentMethod: 'admin', paymentStatus: 'paid', placedByAdmin: true },
      { new: true }
    ).lean();

    return NextResponse.json({ order: saved }, { status: 201 });
  } catch (err) {
    if (err instanceof OrderError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    console.error('Admin order failed:', err);
    return NextResponse.json({ error: 'Could not create admin order' }, { status: 500 });
  }
}
