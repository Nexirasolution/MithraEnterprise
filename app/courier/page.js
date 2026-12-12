'use client';
import { useCallback, useEffect, useRef, useState } from 'react';

const serif = { fontFamily: "Georgia, 'Times New Roman', serif" };
const card = 'bg-white rounded-2xl border border-[#B76E79]/30 shadow-[0_8px_30px_-18px_rgba(112,45,36,0.45)]';
// text-base stops iPhones from zooming in when a field is tapped
const input = 'w-full h-12 rounded-xl border border-[#B76E79]/40 bg-white px-4 text-base text-[#4A211B] outline-none focus:border-[#702D24] focus:ring-2 focus:ring-[#D4AF37]/40';
const primary = 'h-12 rounded-xl bg-[#702D24] px-5 text-sm font-semibold text-white active:scale-[0.99] disabled:opacity-50';
const soft = 'h-11 flex items-center justify-center rounded-xl border border-[#B76E79]/40 text-sm font-medium text-[#702D24]';
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
const address = (a = {}) => [a.line1, a.line2, a.landmark, a.city, a.state, a.pincode].filter(Boolean).join(', ');
const kg = (g) => `${(g / 1000).toFixed(2)} kg`;

export default function CourierPage() {
  const [data, setData] = useState(null);
  const [auth, setAuth] = useState(true);
  const [tab, setTab] = useState('pending');
  const [date, setDate] = useState(today());
  const [search, setSearch] = useState('');
  const [sel, setSel] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const latest = useRef(0);

  const load = useCallback(async () => {
    const id = ++latest.current;
    setLoading(true); setError('');
    try {
      const res = await fetch(`/api/courier/orders?tab=${tab}&date=${date}`, { cache: 'no-store' });
      if (id !== latest.current) return;
      if (res.status === 401) return setAuth(false);
      if (!res.ok) throw new Error();
      const json = await res.json();
      if (id !== latest.current) return;
      setAuth(true); setData(json);
    } catch {
      if (id === latest.current) { setData(null); setError('Could not load orders. Check your internet and refresh.'); }
    } finally {
      if (id === latest.current) setLoading(false);
    }
  }, [tab, date]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(''), 3000);
    return () => clearTimeout(t);
  }, [notice]);

  async function send(url, e) {
    e.preventDefault();
    setBusy(true); setError('');
    const body = { ...Object.fromEntries(new FormData(e.target)), id: sel?.id };
    try {
      const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      if (!res.ok) return setError((await res.json().catch(() => ({}))).error || 'Something went wrong');
      if (sel) setNotice(`Order ${sel.orderNumber} saved`);
      setSel(null);
      load();
    } catch {
      setError('No connection. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  async function copy(o) {
    try {
      await navigator.clipboard.writeText(`${o.customer}, ${address(o.to)}. Phone ${o.phone}`);
      setNotice('Address copied');
    } catch {
      setNotice('Could not copy the address');
    }
  }

  async function logout() {
    await fetch('/api/courier/login', { method: 'DELETE' });
    setData(null); setAuth(false); setError('');
  }

  if (!auth) return (
    <div className="min-h-screen bg-[#702D24] flex items-center justify-center p-5">
      <form onSubmit={(e) => send('/api/courier/login', e)} className={`${card} w-full max-w-sm space-y-4 p-6 border-t-4 border-t-[#D4AF37]`}>
        <div className="text-center text-[#702D24]">
          <h1 className="text-2xl" style={serif}>Mithraa Enterprises</h1>
          <p className="mt-1 text-sm text-[#8A5F58]">Courier partner sign in</p>
        </div>
        <input name="email" type="email" required autoComplete="username" placeholder="Email" className={input} />
        <input name="password" type="password" required autoComplete="current-password" placeholder="Password" className={input} />
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <button disabled={busy} className={`${primary} w-full`}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
    </div>
  );

  const q = search.trim().toLowerCase();
  const orders = (data?.orders || []).filter((o) =>
    [o.orderNumber, o.customer, o.phone, o.trackingId, address(o.to)].join(' ').toLowerCase().includes(q));
  const from = data?.from;

  return (
    <div className="min-h-screen bg-[#FDF2F5] text-[#4A211B] pb-10">
      <header className="bg-[#702D24] text-white border-b-4 border-[#D4AF37] px-4 pt-5 pb-16">
        <div className="mx-auto max-w-5xl flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-2xl truncate" style={serif}>{data?.name || 'Courier'}</h1>
            {from && <p className="mt-2 text-sm text-white/85">Pickup from {from.name}, {from.address}</p>}
            {from?.phone && <a href={`tel:${from.phone}`} className="text-sm underline text-[#F5E6A8]">{from.phone}</a>}
          </div>
          <button onClick={logout} className="shrink-0 h-10 rounded-full border border-white/40 px-4 text-sm">Logout</button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 -mt-11 space-y-4">
        <section className={`${card} p-3 space-y-3`}>
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-[#FDF2F5] p-1">
            {[['pending', 'To ship'], ['shipped', 'Shipped']].map(([t, label]) => (
              <button key={t} onClick={() => { if (t !== tab) { setData(null); setTab(t); } }} aria-pressed={tab === t}
                className={`h-11 rounded-lg text-sm font-semibold ${tab === t ? 'bg-[#702D24] text-white' : 'text-[#8A5F58]'}`}>{label}</button>
            ))}
          </div>
          <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
            <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, phone, pincode or order" className={input} />
            <div className="flex gap-2">
              <input type="date" aria-label={tab === 'pending' ? 'Order date' : 'Shipped date'} value={date} onChange={(e) => setDate(e.target.value)} className={`${input} min-w-0`} />
              <button onClick={() => setDate(date ? '' : today())} className={`${soft} h-12 shrink-0 px-4`}>{date ? 'All dates' : 'Today'}</button>
            </div>
          </div>
        </section>

        {!loading && data && (
          <p className="text-sm text-[#8A5F58]">
            <b className="text-[#702D24]">{orders.length}</b> parcels, <b className="text-[#702D24]">{kg(orders.reduce((s, o) => s + o.grams, 0))}</b> total
          </p>
        )}
        {error && !sel && <p role="alert" className={`${card} p-4 text-sm text-red-700`}>{error}</p>}
        {loading && <p className={`${card} p-8 text-center text-sm animate-pulse`}>Loading orders…</p>}
        {!loading && data && orders.length === 0 && (
          <p className={`${card} p-8 text-center text-sm`}>{q ? 'No parcels match your search.' : date ? 'No parcels for this date. Tap “All dates” to see the rest.' : 'No parcels here yet.'}</p>
        )}

        <div className="grid gap-4 md:grid-cols-2">
          {!loading && orders.map((o) => (
            <article key={o.id} className={`${card} p-4 flex flex-col gap-3`}>
              <div className="flex items-start justify-between gap-3 border-b border-dashed border-[#B76E79]/50 pb-3">
                <div className="min-w-0">
                  <p className="font-semibold break-all">{o.orderNumber}</p>
                  <p className="text-xs text-[#8A5F58]">Ordered {new Date(o.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-xl text-[#702D24]" style={serif}>{kg(o.grams)}</p>
                  <p className="text-xs text-[#8A5F58]">{o.pieces} pieces</p>
                </div>
              </div>
              <div className="flex-1 space-y-1">
                <p className="text-lg leading-snug" style={serif}>{o.customer}</p>
                <p className="text-sm leading-relaxed break-words">{address(o.to)}</p>
                <p className="text-sm font-medium">{o.phone}</p>
              </div>
              {o.missing && <p className="rounded-lg bg-[#F5E6A8]/60 px-3 py-2 text-xs">Weight is incomplete. Please weigh this parcel.</p>}
              {o.cod > 0 && <p className="rounded-lg bg-[#F8DDE6] px-3 py-2 text-sm font-semibold">Collect cash ₹{o.cod}</p>}
              {tab === 'shipped' && (
                <div className="rounded-lg bg-[#FDF2F5] px-3 py-2 text-sm">
                  <p className="break-all">Tracking {o.trackingId}</p>
                  <p>Charge ₹{o.charge}, <b className={o.paid ? 'text-green-700' : 'text-[#B0503A]'}>{o.paid ? 'paid' : 'unpaid'}</b></p>
                </div>
              )}
              <div className="grid grid-cols-3 gap-2">
                <a href={`tel:${o.phone}`} className={soft}>Call</a>
                <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address(o.to))}`} target="_blank" rel="noreferrer" className={soft}>Map</a>
                <button onClick={() => copy(o)} className={soft}>Copy</button>
              </div>
              {!o.paid && (
                <button onClick={() => { setError(''); setSel(o); }} className={primary}>{tab === 'shipped' ? 'Edit price or tracking' : 'Add price and tracking'}</button>
              )}
            </article>
          ))}
        </div>
      </main>

      {sel && (
        <div role="dialog" aria-modal="true" aria-label={`Order ${sel.orderNumber}`} onKeyDown={(e) => e.key === 'Escape' && setSel(null)}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#4A211B]/60 sm:p-4">
          <form onSubmit={(e) => send('/api/courier/orders', e)} className="w-full max-w-md max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] space-y-4 border-t-4 border-[#D4AF37]">
            <div>
              <h2 className="text-xl text-[#702D24] break-all" style={serif}>Order {sel.orderNumber}</h2>
              <p className="mt-1 text-sm">{sel.customer}, {address(sel.to)}</p>
              <p className="text-sm text-[#8A5F58]">{kg(sel.grams)}, {sel.pieces} pieces</p>
            </div>
            <label className="block text-sm font-medium space-y-1">
              <span>Courier price (₹)</span>
              <input name="charge" type="number" inputMode="decimal" min="1" step="0.01" required autoFocus defaultValue={sel.charge} className={input} />
            </label>
            <label className="block text-sm font-medium space-y-1">
              <span>Tracking number</span>
              <input name="trackingId" required autoComplete="off" autoCapitalize="characters" defaultValue={sel.trackingId} className={input} />
            </label>
            {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
            <div className="grid grid-cols-[1fr_2fr] gap-2">
              <button type="button" onClick={() => setSel(null)} className={`${soft} h-12`}>Cancel</button>
              <button disabled={busy} className={primary}>{busy ? 'Saving…' : tab === 'shipped' ? 'Save changes' : 'Save and mark shipped'}</button>
            </div>
          </form>
        </div>
      )}

      {notice && <p role="status" className="fixed bottom-4 inset-x-4 z-[60] mx-auto max-w-sm rounded-xl bg-[#4A211B] px-4 py-3 text-center text-sm text-white">{notice}</p>}
    </div>
  );
}