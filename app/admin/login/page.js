'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';

// Theme: rose pink / champagne gold / maroon (keep in sync with the homepage)
const INK = '#4A211B';                     // Dark Brown: primary text
const INK_SOFT = '#8A5F58';                // muted brown: secondary text
const ROSE = '#D96B91';                    // Rose Pink: focus border
const GOLD = '#D4AF37';                    // Champagne Gold: card top edge
const MAROON = '#702D24';                  // Deep Maroon: brand name
const PAPER = '#FDF2F5';                   // Soft Pink: page background
const CARD = '#FFFFFF';                    // Pure White: card, inputs
const LINE = 'rgba(183, 110, 121, 0.35)';  // Rose Gold at 35%: borders

const inputClass =
  'w-full px-3 py-2.5 text-sm outline-none transition-colors focus:border-[#D96B91]';
const inputStyle = { border: `1px solid ${LINE}`, borderRadius: '4px', color: INK, background: CARD };

export default function AdminLoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  async function submit(e) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        router.push('/admin');
        router.refresh();
      } else {
        toast.error(data.error || 'Login failed');
      }
    } catch {
      toast.error('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4" style={{ background: PAPER }}>
      <form
        onSubmit={submit}
        className="w-full max-w-[360px] p-7"
        style={{ background: CARD, border: `1px solid ${LINE}`, borderTop: `2px solid ${GOLD}`, borderRadius: '4px' }}
      >
        <div className="text-center mb-7">
          <h1 className="text-xl font-medium" style={{ color: MAROON, fontFamily: "Georgia, 'Times New Roman', serif" }}>
            Mithraa Enterprises
          </h1>
          <p className="text-xs mt-1.5" style={{ color: INK_SOFT }}>Admin sign in</p>
        </div>

        <div className="space-y-3">
          <input
            type="email"
            required
            placeholder="Admin email"
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={inputClass}
            style={inputStyle}
          />
          <input
            type="password"
            required
            placeholder="Password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={inputClass}
            style={inputStyle}
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full mt-5 py-2.5 text-sm font-semibold text-white transition-colors bg-[#D96B91] enabled:hover:bg-[#C77A91] disabled:opacity-50 disabled:cursor-not-allowed"
          style={{ borderRadius: '4px', outlineColor: ROSE }}
        >
          {loading ? 'Signing in…' : 'Sign In'}
        </button>
      </form>
    </div>
  );
}