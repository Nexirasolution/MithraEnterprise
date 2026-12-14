'use client';

import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Trash2, Plus } from 'lucide-react';
import { INDIAN_STATES } from '@/lib/indianStates';
import { getYouTubeId } from '@/lib/youtube';
import { calculateShipping } from '@/lib/shipping';

const LIVE_DAYS = [
  ['yesterday', 'Yesterday (replay)'],
  ['today', 'Today (live)'],
  ['tomorrow', 'Tomorrow (upcoming)']
];

// Starting price charts (₹ for 0–1 kg, 1–2 kg, ... 9–10 kg)
const OTHER_RATES = [80, 150, 190, 230, 260, 300, 340, 370, 410, 440];
const TAMIL_NADU_RATES = [60, 90, 120, 160, 200, 230, 260, 300, 330, 370];
const EXTRA_PER_KG = 40;

const TAMIL_NADU =
  INDIAN_STATES.find((s) => s.replace(/\s/g, '').toLowerCase() === 'tamilnadu') || 'Tamil Nadu';

const inputClass = 'w-full border rounded-lg px-3 py-2 text-sm mt-1';

// Empty input = null
const numOrNull = (v) => (v === '' ? null : Number(v));

const isIncomplete = (slabs) => slabs.some((v) => v === null || v === undefined || v < 0);

// If no chart has been saved yet, fill in the starting rates.
function withStartingRates(s) {
  const stateShipping = s.stateShipping || [];
  if (s.weightSlabs?.length) return { ...s, stateShipping, prefilled: false };

  const hasTamilNadu = stateShipping.some((r) => r.state === TAMIL_NADU);
  const rules = hasTamilNadu
    ? stateShipping
    : [{ state: TAMIL_NADU, enabled: true, freeShippingAbove: null }, ...stateShipping];

  return {
    ...s,
    weightSlabs: OTHER_RATES,
    extraPerKg: EXTRA_PER_KG,
    stateShipping: rules.map((r) =>
      r.state === TAMIL_NADU && !r.weightSlabs?.length
        ? { ...r, weightSlabs: TAMIL_NADU_RATES, extraPerKg: EXTRA_PER_KG }
        : r
    ),
    prefilled: true
  };
}

function Section({ title, hint, children }) {
  return (
    <section className="card-soft p-4 sm:p-5 space-y-3">
      <div>
        <h2 className="font-semibold text-base">{title}</h2>
        {hint && <p className="text-xs text-brand-ink/50 mt-0.5">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

function Field({ label, hint, children }) {
  return (
    <label className="block">
      <span className="text-sm font-medium">{label}</span>
      {children}
      {hint && <span className="block text-xs text-brand-ink/50 mt-1">{hint}</span>}
    </label>
  );
}

// Weight price chart editor
function RateChart({ slabs, extraPerKg, onSlabs, onExtra }) {
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2">
        {slabs.map((price, i) => (
          <label key={i} className="flex items-center justify-between gap-3 text-sm">
            <span className="whitespace-nowrap">{i} to {i + 1} kg</span>
            <span className="flex items-center gap-1">
              ₹
              <input
                type="number"
                min="0"
                inputMode="numeric"
                className="w-24 border rounded-lg px-2 py-1.5 text-sm"
                value={price ?? ''}
                onChange={(e) => onSlabs(slabs.map((p, j) => (j === i ? numOrNull(e.target.value) : p)))}
              />
            </span>
          </label>
        ))}
      </div>

      <div className="flex flex-wrap gap-4 text-sm">
        <button
          type="button"
          className="text-brand-magenta font-medium flex items-center gap-1"
          onClick={() => onSlabs([...slabs, null])}
        >
          <Plus size={14} /> Add {slabs.length} to {slabs.length + 1} kg
        </button>
        {slabs.length > 1 && (
          <button type="button" className="text-brand-ink/60" onClick={() => onSlabs(slabs.slice(0, -1))}>
            Remove last row
          </button>
        )}
      </div>

      <label className="flex flex-wrap items-center gap-2 text-sm border-t pt-3">
        Above {slabs.length} kg, add ₹
        <input
          type="number"
          min="0"
          inputMode="numeric"
          className="w-20 border rounded-lg px-2 py-1.5 text-sm"
          value={extraPerKg ?? ''}
          onChange={(e) => onExtra(numOrNull(e.target.value))}
        />
        for each extra kg
      </label>
    </div>
  );
}

export default function AdminSettingsPage() {
  const [form, setForm] = useState(null);
  const [stateToAdd, setStateToAdd] = useState('');
  const [testState, setTestState] = useState(TAMIL_NADU);
  const [testKg, setTestKg] = useState('2.5');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch('/api/admin/settings')
      .then((r) => r.json())
      .then((d) =>
        setForm(
          withStartingRates({
            ...d.settings,
            marquee: {
              enabled: d.settings.marquee?.enabled !== false,
              messages: d.settings.marquee?.messages || []
            },
            liveStreams: {
              yesterday: { title: '', url: '', ...d.settings.liveStreams?.yesterday },
              today: { title: '', url: '', ...d.settings.liveStreams?.today },
              tomorrow: { title: '', url: '', ...d.settings.liveStreams?.tomorrow }
            }
          })
        )
      )
      .catch(() => toast.error('Could not load settings. Please refresh the page.'));
  }, []);

  async function submit(e) {
    e.preventDefault();

    const badDay = LIVE_DAYS.find(([day]) => {
      const url = form.liveStreams[day].url.trim();
      return url && !getYouTubeId(url);
    });
    if (badDay) {
      toast.error(`${badDay[1]}: not a valid YouTube link`);
      return;
    }

    if (isIncomplete(form.weightSlabs)) {
      toast.error('Fill every price in the "All other states" chart');
      return;
    }
    const badRule = form.stateShipping.find((r) => r.enabled !== false && isIncomplete(r.weightSlabs || []));
    if (badRule) {
      toast.error(`Fill every price in the ${badRule.state} chart`);
      return;
    }

    const { prefilled, ...body } = form;
    setSaving(true);
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      if (!res.ok) throw new Error();
      setForm((f) => ({ ...f, prefilled: false }));
      toast.success('Settings saved');
    } catch {
      toast.error('Could not save settings');
    } finally {
      setSaving(false);
    }
  }

  function set(patch) {
    setForm((f) => ({ ...f, ...patch }));
  }

  function addStateRule() {
    if (!stateToAdd) return;
    setForm((f) => ({
      ...f,
      stateShipping: [
        ...f.stateShipping,
        {
          state: stateToAdd,
          enabled: true,
          weightSlabs: [...f.weightSlabs],
          extraPerKg: f.extraPerKg,
          freeShippingAbove: null
        }
      ]
    }));
    setStateToAdd('');
  }

  function updateRule(idx, patch) {
    setForm((f) => ({
      ...f,
      stateShipping: f.stateShipping.map((r, i) => (i === idx ? { ...r, ...patch } : r))
    }));
  }

  function removeRule(idx) {
    setForm((f) => ({ ...f, stateShipping: f.stateShipping.filter((_, i) => i !== idx) }));
  }

  function updateLive(day, patch) {
    setForm((f) => ({
      ...f,
      liveStreams: { ...f.liveStreams, [day]: { ...f.liveStreams[day], ...patch } }
    }));
  }

  function updateMarquee(patch) {
    setForm((f) => ({ ...f, marquee: { ...f.marquee, ...patch } }));
  }

  if (!form) return <p className="text-brand-ink/50">Loading...</p>;

  const availableStates = INDIAN_STATES.filter((s) => !form.stateShipping.some((r) => r.state === s));

  // Price preview uses the same calculation as checkout.
  const test = calculateShipping(form, {
    subtotal: 0,
    totalQty: 1,
    totalWeightGrams: Math.round((Number(testKg) || 0) * 1000),
    state: testState
  });

  return (
    <div className="max-w-3xl">
      <h1 className="font-display text-2xl font-bold text-brand-magenta mb-5">Store Settings</h1>

      <form onSubmit={submit} className="space-y-5">
        <Section title="Store details">
          <Field label="Store Name">
            <input className={inputClass} value={form.storeName || ''} onChange={(e) => set({ storeName: e.target.value })} />
          </Field>
          <Field label="WhatsApp Number (with country code)">
            <input className={inputClass} value={form.whatsapp || ''} onChange={(e) => set({ whatsapp: e.target.value })} />
          </Field>
          <Field label="Instagram Handle">
            <input className={inputClass} value={form.instagram || ''} onChange={(e) => set({ instagram: e.target.value })} />
          </Field>
          <Field label="Address">
            <input className={inputClass} value={form.address || ''} onChange={(e) => set({ address: e.target.value })} />
          </Field>
        </Section>

        <Section title="Top scrolling text" hint="Only the text you add here scrolls at the top of the website.">
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={form.marquee.enabled}
              onChange={(e) => updateMarquee({ enabled: e.target.checked })}
            />
            Show on website
          </label>

          {form.marquee.messages.map((msg, idx) => (
            <div key={idx} className="flex gap-2">
              <input
                className="flex-1 min-w-0 border rounded-lg px-3 py-2 text-sm"
                maxLength={200}
                placeholder="e.g. New arrivals every week"
                value={msg}
                onChange={(e) =>
                  updateMarquee({
                    messages: form.marquee.messages.map((m, i) => (i === idx ? e.target.value : m))
                  })
                }
              />
              <button
                type="button"
                title="Remove text"
                className="text-brand-magenta p-2"
                onClick={() => updateMarquee({ messages: form.marquee.messages.filter((_, i) => i !== idx) })}
              >
                <Trash2 size={15} />
              </button>
            </div>
          ))}

          <button
            type="button"
            className="btn-primary text-sm flex items-center gap-1 disabled:opacity-50"
            disabled={form.marquee.messages.length >= 20}
            onClick={() => updateMarquee({ messages: [...form.marquee.messages, ''] })}
          >
            <Plus size={14} /> Add text
          </button>
        </Section>

        {/* ───────── YouTube live ───────── */}
        {/* <Section title="YouTube Live" hint="Leave a link blank to hide that day on the website.">
          {LIVE_DAYS.map(([day, label]) => {
            const url = form.liveStreams[day].url;
            const invalid = url.trim() && !getYouTubeId(url);
            return (
              <div key={day} className="border rounded-lg p-3">
                <label className="text-sm font-medium">{label}</label>
                <input
                  className={inputClass}
                  placeholder="Title (optional)"
                  value={form.liveStreams[day].title}
                  onChange={(e) => updateLive(day, { title: e.target.value })}
                />
                <input
                  className={`${inputClass} ${invalid ? 'border-red-400' : ''}`}
                  placeholder="https://www.youtube.com/live/XXXXXXXXXXX"
                  value={url}
                  onChange={(e) => updateLive(day, { url: e.target.value })}
                />
                {invalid && <p className="text-xs text-red-500 mt-1">Not a valid YouTube link.</p>}
              </div>
            );
          })}
        </Section> */}

        {form.prefilled && (
          <p className="text-sm rounded-lg border border-amber-300 bg-amber-50 text-amber-900 px-4 py-3">
            Your weight rates are filled in below. Press <strong>Save Settings</strong> to start using them.
          </p>
        )}

        <Section
          title="Shipping rates: all other states"
          hint="Used for every state that doesn't have its own chart. Weight is rounded up: 1.2 kg is charged as 1 to 2 kg."
        >
          <RateChart
            slabs={form.weightSlabs}
            extraPerKg={form.extraPerKg}
            onSlabs={(weightSlabs) => set({ weightSlabs })}
            onExtra={(v) => set({ extraPerKg: v })}
          />
        </Section>

        <Section title="State rates" hint="Give a state its own price chart, or stop delivery to it.">
          {form.stateShipping.map((r, idx) => {
            const ownChart = r.weightSlabs?.length > 0;
            const deliver = r.enabled !== false;
            return (
              <div key={r.state} className="border rounded-lg p-3 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="font-semibold text-sm">{r.state}</h3>
                  <button type="button" onClick={() => removeRule(idx)} className="text-brand-magenta p-1" title={`Remove ${r.state}`}>
                    <Trash2 size={15} />
                  </button>
                </div>

                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={deliver} onChange={(e) => updateRule(idx, { enabled: e.target.checked })} />
                  We deliver to this state
                </label>

                {deliver && (
                  <>
                    <label className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={ownChart}
                        onChange={(e) =>
                          updateRule(idx, {
                            weightSlabs: e.target.checked ? [...form.weightSlabs] : [],
                            extraPerKg: e.target.checked ? form.extraPerKg : null
                          })
                        }
                      />
                      Use a separate price chart
                    </label>

                    {ownChart && (
                      <RateChart
                        slabs={r.weightSlabs}
                        extraPerKg={r.extraPerKg}
                        onSlabs={(weightSlabs) => updateRule(idx, { weightSlabs })}
                        onExtra={(v) => updateRule(idx, { extraPerKg: v })}
                      />
                    )}

                    <Field label="Free shipping above (₹)" hint="Leave blank to use the store-wide value below.">
                      <input
                        type="number"
                        min="0"
                        className={inputClass}
                        value={r.freeShippingAbove ?? ''}
                        onChange={(e) => updateRule(idx, { freeShippingAbove: numOrNull(e.target.value) })}
                      />
                    </Field>
                  </>
                )}
              </div>
            );
          })}

          <div className="flex gap-2">
            <select
              className="flex-1 min-w-0 border rounded-lg px-3 py-2 text-sm"
              value={stateToAdd}
              onChange={(e) => setStateToAdd(e.target.value)}
              aria-label="State to add"
            >
              <option value="">Select a state…</option>
              {availableStates.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            <button type="button" onClick={addStateRule} disabled={!stateToAdd} className="btn-primary text-sm flex items-center gap-1 disabled:opacity-50">
              <Plus size={14} /> Add state
            </button>
          </div>
        </Section>

        <Section title="Check a shipping charge" hint="Try a state and weight before saving.">
          <div className="grid grid-cols-2 gap-3">
            <Field label="State">
              <select className={inputClass} value={testState} onChange={(e) => setTestState(e.target.value)}>
                {INDIAN_STATES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </Field>
            <Field label="Parcel weight (kg)">
              <input type="number" min="0" step="0.1" className={inputClass} value={testKg} onChange={(e) => setTestKg(e.target.value)} />
            </Field>
          </div>
          <p className="text-sm">
            {!test.deliverable
              ? `No delivery to ${testState}.`
              : <>Shipping charge: <strong className="text-brand-magenta text-lg">₹{test.shippingCost}</strong></>}
          </p>
        </Section>

        <Section title="Other shipping options">
          <Field label="Free shipping above (₹)" hint="0 turns free shipping off.">
            <input type="number" min="0" className={inputClass} value={form.freeShippingAbove ?? 0} onChange={(e) => set({ freeShippingAbove: Number(e.target.value) })} />
          </Field>
          <Field label="Default weight per piece (grams)" hint="Used only for products that have no weight entered.">
            <input type="number" min="0" className={inputClass} value={form.weightPerPiece ?? 0} onChange={(e) => set({ weightPerPiece: Number(e.target.value) })} />
          </Field>
        </Section>

        <Section title="Search engine (SEO)">
          <Field label="SEO Title">
            <input className={inputClass} value={form.seoTitle || ''} onChange={(e) => set({ seoTitle: e.target.value })} />
          </Field>
          <Field label="SEO Description">
            <textarea className={inputClass} rows={3} value={form.seoDescription || ''} onChange={(e) => set({ seoDescription: e.target.value })} />
          </Field>
        </Section>

        <div className="sticky bottom-0 py-3 bg-white/95 border-t">
          <button type="submit" disabled={saving} className="btn-primary text-sm w-full sm:w-auto disabled:opacity-50">
            {saving ? 'Saving…' : 'Save Settings'}
          </button>
        </div>
      </form>
    </div>
  );
}