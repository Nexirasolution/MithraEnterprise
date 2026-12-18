'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';

const MAROON = '#702D24';
const LINE = 'rgba(183, 110, 121, 0.35)';

// prepare(): validates the checkout form and returns the order data (or null)
// onPlaced(order): runs after the order is saved
export default function AdminOrderButton({ disabled, prepare, onPlaced }) {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  function close() {
    setOpen(false);
    setPassword('');
  }

  async function confirm() {
    if (busy) return;
    if (!password) { toast.error('Enter the admin password'); return; }
    setBusy(true);
    try {
      const orderData = await prepare();
      if (!orderData) { close(); return; }

      const res = await fetch('/api/orders/admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...orderData, password }),
      });
      const data = await res.json();
      if (!res.ok) { toast.error(data.error || 'Could not place order'); return; }

      toast.success('Admin order placed');
      onPlaced(data.order);
    } catch {
      toast.error('Something went wrong. Check admin orders before trying again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen(true)}
        className="w-full py-3 text-sm font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
        style={{ border: `1px solid ${MAROON}`, color: MAROON, background: '#fff', borderRadius: '4px' }}
      >
        Place Order (Admin)
      </button>

      {open && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-5 bg-black/40">
          <div role="dialog" aria-modal="true" aria-label="Admin password" className="w-full max-w-xs bg-white p-5 rounded-md">
            <p className="text-sm font-semibold mb-3" style={{ color: MAROON }}>Enter admin password</p>
            <input
              type="password"
              autoFocus
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && confirm()}
              className="w-full text-sm px-3.5 py-2.5 outline-none rounded"
              style={{ border: `1px solid ${LINE}` }}
            />
            <div className="flex gap-2 mt-4">
              <button type="button" onClick={close} disabled={busy} className="flex-1 py-2.5 text-sm rounded" style={{ border: `1px solid ${LINE}` }}>
                Cancel
              </button>
              <button type="button" onClick={confirm} disabled={busy} className="flex-1 py-2.5 text-sm font-semibold text-white rounded disabled:opacity-60" style={{ background: MAROON }}>
                {busy ? 'Placing…' : 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
