'use client';
import { useCallback, useEffect, useState } from 'react';
import { formatINR } from '@/lib/utils';

const box = 'bg-white border border-[#B76E79]/40 rounded';
const day = (d) => (d ? new Date(d).toLocaleDateString('en-IN') : '');

export default function CourierReport() {
  const [rows, setRows] = useState([]);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [status, setStatus] = useState('all');
  const [error, setError] = useState('');
  const [loaded, setLoaded] = useState('');
  const [saving, setSaving] = useState(false);
  const range = `${from}|${to}`;

  const load = useCallback(async () => {
    const res = await fetch(`/api/admin/courier?from=${from}&to=${to}`, { cache: 'no-store' });
    if (!res.ok) return setError('Could not load the report');
    setError('');
    setRows((await res.json()).orders);
    setLoaded(`${from}|${to}`);
  }, [from, to]);
  useEffect(() => { load(); }, [load]);

  async function mark(ids, paid) {
    if (!window.confirm(`Mark ${ids.length} order(s) as ${paid ? 'paid' : 'unpaid'}?`)) return;
    setSaving(true);
    const res = await fetch('/api/admin/courier', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ids, paid }) });
    if (!res.ok) { setSaving(false); return setError('Could not update payment status'); }
    await load();
    setSaving(false);
  }

  const sum = (list) => list.reduce((t, o) => t + o.courier.charge, 0);
  const unpaid = rows.filter((o) => !o.courier.paid);
  const shown = rows.filter((o) => status === 'all' || (status === 'paid') === !!o.courier.paid);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl text-[#702D24]">Courier report</h1>
      <div className="grid sm:grid-cols-3 gap-3">
        {[['Total courier charges', rows], ['Paid', rows.filter((o) => o.courier.paid)], ['To pay', unpaid]].map(([label, list]) => (
          <div key={label} className={`${box} p-4`}>
            <p className="text-xs">{label}</p>
            <p className="text-2xl text-[#702D24]">{formatINR(sum(list))}</p>
            <p className="text-xs">{list.length} orders</p>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-2 sm:flex gap-2 items-end">
        <label className="min-w-0 text-sm">From<input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="block w-full h-11 min-w-0 rounded border bg-white px-2 text-base" /></label>
        <label className="min-w-0 text-sm">To<input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="block w-full h-11 min-w-0 rounded border bg-white px-2 text-base" /></label>
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="col-span-2 h-11 rounded border bg-white px-2 text-base">
          <option value="all">All</option><option value="unpaid">Unpaid</option><option value="paid">Paid</option>
        </select>
      </div>
      <div className={`${box} p-4 flex flex-wrap gap-3 items-center justify-between text-sm`}>
        <p>
          {!from || !to ? 'Select a From and To date to save a payment.'
            : from > to ? 'The From date must be on or before the To date.'
            : loaded !== range ? 'Loading these dates…'
            : unpaid.length ? `${day(from)} to ${day(to)}: ${unpaid.length} unpaid orders, ${formatINR(sum(unpaid))}`
            : 'Nothing left to pay for these dates.'}
        </p>
        <button
          disabled={saving || !from || !to || from > to || loaded !== range || !unpaid.length}
          onClick={() => mark(unpaid.map((o) => o._id), true)}
          className="w-full sm:w-auto h-12 bg-[#702D24] text-white rounded px-4 font-medium disabled:opacity-40"
        >
          {saving ? 'Saving…' : 'Save as paid'}
        </button>
      </div>
      {error && <p className="text-sm text-red-700">{error}</p>}
      <ul className="md:hidden space-y-3">
        {shown.map((o) => (
          <li key={o._id} className={`${box} p-4 text-sm space-y-2`}>
            <div className="flex justify-between gap-3">
              <p className="font-semibold break-all">{o.orderNumber}</p>
              <p className="shrink-0 text-lg text-[#702D24]">{formatINR(o.courier.charge)}</p>
            </div>
            <p>{o.customer?.name}, {o.shippingAddress?.city}</p>
            <p className="break-all text-[#8A5F58]">{o.courier.partner}, tracking {o.courier.trackingId}</p>
            <p className="text-[#8A5F58]">Shipped {day(o.courier.shippedAt)}, order {o.status}</p>
            <div className="flex items-center justify-between gap-3 border-t border-[#B76E79]/20 pt-2">
              <b className={o.courier.paid ? 'text-green-700' : 'text-[#B0503A]'}>{o.courier.paid ? `Paid ${day(o.courier.paidAt)}` : 'Unpaid'}</b>
              <button onClick={() => mark([o._id], !o.courier.paid)} className="h-11 rounded border border-[#B76E79]/40 px-4 text-[#702D24]">{o.courier.paid ? 'Undo' : 'Mark paid'}</button>
            </div>
          </li>
        ))}
        {shown.length === 0 && <li className={`${box} p-4 text-sm`}>No courier entries for this filter.</li>}
      </ul>
      <div className={`${box} hidden md:block overflow-x-auto`}>
        <table className="w-full text-sm whitespace-nowrap">
          <thead>
            <tr className="text-left border-b">
              {['Shipped', 'Order', 'Customer', 'Courier', 'Tracking', 'Order status', 'Price', 'Payment'].map((h) => <th key={h} className="p-3">{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {shown.map((o) => (
              <tr key={o._id} className="border-b border-[#B76E79]/20">
                <td className="p-3">{day(o.courier.shippedAt)}</td>
                <td className="p-3">{o.orderNumber}</td>
                <td className="p-3">{o.customer?.name}, {o.shippingAddress?.city}</td>
                <td className="p-3">{o.courier.partner}</td>
                <td className="p-3">{o.courier.trackingId}</td>
                <td className="p-3">{o.status}</td>
                <td className="p-3">{formatINR(o.courier.charge)}</td>
                <td className="p-3">
                  {o.courier.paid ? `Paid ${day(o.courier.paidAt)}` : 'Unpaid'}{' '}
                  <button onClick={() => mark([o._id], !o.courier.paid)} className="underline ml-2">{o.courier.paid ? 'Undo' : 'Mark paid'}</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {shown.length === 0 && <p className="p-4 text-sm">No courier entries for this filter.</p>}
      </div>
    </div>
  );
}