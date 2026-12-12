import jwt from 'jsonwebtoken';

export const COURIER_COOKIE = 'me_courier_token';

// Must differ from JWT_SECRET, or a courier token would also pass the admin check.
function secret() {
  const s = process.env.COURIER_JWT_SECRET;
  if (!s || s === process.env.JWT_SECRET) throw new Error('Set COURIER_JWT_SECRET (different from JWT_SECRET)');
  return s;
}

export const accounts = () => JSON.parse(process.env.COURIER_ACCOUNTS || '[]');
export const signCourier = (email) => jwt.sign({ email }, secret(), { expiresIn: '7d' });

export function getCourier(req) {
  const token = req.cookies.get(COURIER_COOKIE)?.value;
  if (!token) return null;
  const key = secret();
  try {
    const { email } = jwt.verify(token, key, { algorithms: ['HS256'] });
    return accounts().find((a) => a.email === email) || null;
  } catch {
    return null;
  }
}
