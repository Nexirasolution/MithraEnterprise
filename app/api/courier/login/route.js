import { NextResponse } from 'next/server';
import { accounts, signCourier, COURIER_COOKIE } from '@/lib/courier';

const cookie = { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/' };

export async function POST(req) {
  const { email, password } = await req.json();
  const user = accounts().find((a) => a.email === email && a.password === password);
  if (!user) return NextResponse.json({ error: 'Wrong email or password' }, { status: 401 });
  const res = NextResponse.json({ name: user.name });
  res.cookies.set(COURIER_COOKIE, signCourier(user.email), { ...cookie, maxAge: 604800 });
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(COURIER_COOKIE, '', { ...cookie, maxAge: 0 });
  return res;
}
