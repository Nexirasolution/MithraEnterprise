'use client';

// Rose pink / champagne gold tokens, same as the product page selectors.
const INK = '#4A211B';       // Dark Brown: text
const INK_SOFT = '#8A625C';  // muted brown: labels
const MAROON = '#702D24';    // Deep Maroon: selected choice, required mark
const LINE = '#B76E79';      // Rose Gold: borders
const PAPER = '#FFFFFF';     // Pure White: chips

// Customization options for crafts, accessories, handbags and gifts
// (e.g. Name Engraving, Strap Colour, Gift Wrap).
// groups: product.optionGroups
// picks:  { [groupName]: choiceLabel }
// onPick(groupName, choiceLabelOrEmpty)
export default function CustomOptionsSelector({ groups, picks, onPick, formatINR }) {
  if (!groups?.length) return null;

  return (
    <div className="mt-4 sm:mt-6 space-y-4">
      {groups.map((g) => {
        const selected = picks[g.name] || '';
        return (
          <div key={g.name}>
            <p className="text-sm mb-2" style={{ color: INK_SOFT }}>
              {g.name}
              {g.required !== false && <span style={{ color: MAROON }}> *</span>}
              {selected && <span style={{ color: INK }}> — {selected}</span>}
            </p>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={g.name}>
              {g.choices.map((c) => {
                const active = selected === c.label;
                return (
                  <button
                    key={c.label}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => onPick(g.name, active && g.required === false ? '' : c.label)}
                    className="px-3.5 py-2 text-sm transition-colors"
                    style={{
                      borderRadius: '8px',
                      border: `1px solid ${active ? MAROON : LINE}`,
                      background: active ? MAROON : PAPER,
                      color: active ? PAPER : INK,
                    }}
                  >
                    {c.label}
                    {c.price > 0 && (
                      <span className="ml-1.5 text-xs" style={{ opacity: active ? 0.85 : 0.65 }}>
                        +{formatINR(c.price)}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}