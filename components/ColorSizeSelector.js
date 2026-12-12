'use client';

// Design tokens: rose pink / champagne gold / maroon theme (same as ProductForm).
const INK = '#4A211B';        // Dark Brown: text
const INK_SOFT = '#8A625C';   // muted brown: secondary text
const PURPLE = '#702D24';     // Deep Maroon: selected chips, low-stock notes
const LINE = '#B76E79';       // Rose Gold: borders
const PAPER = '#FFFFFF';      // Pure White: chips
const WASH = '#FDF2F5';       // Soft Pink: image placeholder fill
const DISABLED = '#C77A91';   // Dusty Pink: text on sold-out options

function chipStyle({ active, disabled }) {
  return {
    borderRadius: '8px',
    border: `1px solid ${disabled ? LINE : active ? PURPLE : LINE}`,
    background: active ? PURPLE : PAPER,
    color: disabled ? DISABLED : active ? PAPER : INK,
    textDecoration: disabled ? 'line-through' : 'none',
    cursor: disabled ? 'not-allowed' : 'pointer',
  };
}

// Optional add-on (Gift Packaging / Extra Accessory). "None" is always offered.
function AddonSelector({ label, options, activeId, onChange, formatINR }) {
  if (!options?.length) return null;
  const active = options.find((o) => o._id === activeId);

  return (
    <div>
      <p className="text-sm mb-2.5" style={{ color: INK_SOFT }}>{label}</p>
      <div className="flex gap-2.5 flex-wrap">
        <button
          type="button"
          onClick={() => onChange('')}
          className="h-9 px-3 text-sm font-medium transition-colors"
          style={chipStyle({ active: !activeId })}
        >
          None
        </button>

        {options.map((opt) => {
          const outOfStock = (opt.stock ?? 0) <= 0;
          const isActive = activeId === opt._id;
          return (
            <button
              key={opt._id}
              type="button"
              disabled={outOfStock}
              onClick={() => onChange(opt._id)}
              className="flex items-center gap-2 h-9 pl-1.5 pr-3 text-sm font-medium transition-colors"
              style={chipStyle({ active: isActive, disabled: outOfStock })}
            >
              {opt.image && (
                <span className="w-6 h-6 rounded-sm overflow-hidden shrink-0" style={{ background: WASH }}>
                  <img src={opt.image} alt="" loading="lazy" decoding="async" className="w-full h-full object-cover" />
                </span>
              )}
              {opt.name}
              {opt.price > 0 && <span style={{ opacity: 0.75 }}>+{formatINR(opt.price)}</span>}
            </button>
          );
        })}
      </div>

      {active?.image && (
        <div className="mt-2.5 w-16 h-16 rounded-md overflow-hidden" style={{ background: WASH }}>
          <img src={active.image} alt={active.name} loading="lazy" decoding="async" className="w-full h-full object-cover" />
        </div>
      )}
      {active && active.stock > 0 && active.stock <= 5 && (
        <p className="mt-2 text-xs font-medium" style={{ color: PURPLE }}>
          Only {active.stock} left in stock
        </p>
      )}
    </div>
  );
}

// Admin-defined customization groups (e.g. Name Engraving, Strap Colour).
// Required groups have no "None" chip; optional groups do.
function OptionGroupSelector({ group, activeLabel, onChange, formatINR }) {
  const required = group.required !== false;
  return (
    <div>
      <p className="text-sm mb-2.5" style={{ color: INK_SOFT }}>
        {group.name}
        {required && <span style={{ color: PURPLE }}> *</span>}
      </p>
      <div className="flex gap-2 flex-wrap">
        {!required && (
          <button
            type="button"
            onClick={() => onChange('')}
            className="h-[36px] px-3 text-sm font-medium transition-colors"
            style={chipStyle({ active: !activeLabel })}
          >
            None
          </button>
        )}
        {(group.choices || []).map((c) => {
          const active = activeLabel === c.label;
          return (
            <button
              key={c.label}
              type="button"
              onClick={() => onChange(c.label)}
              className="h-[36px] px-3 text-sm font-medium transition-colors"
              style={chipStyle({ active })}
            >
              {c.label}
              {c.price > 0 && <span style={{ opacity: 0.75 }}> +{formatINR(c.price)}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default function ColorSizeSelector({
  variants,
  activeVariant,
  onColorChange,
  activeSize,
  onSizeChange,
  hideSizes = false, // true for categories without sizes: hides the size picker + size chart link
  sizeChartImages,
  onViewSizeChart,
  // Customization groups: [{ name, required, choices: [{ label, price }] }]
  optionGroups,
  activeOptions = {}, // { [groupName]: choiceLabel }
  onOptionChange,     // (groupName, choiceLabel) => void
  // Gift packaging (stored as pantOptions) / extra accessory (stored as shawlOptions)
  pantOptions,
  activePantId,
  onPantChange,
  shawlOptions,
  activeShawlId,
  onShawlChange,
  formatINR,
}) {
  // Common-stock variants keep stock 0 on each size; the shared pool is variant.commonStock.
  const isCommon = activeVariant?.stockMode === 'common';
  const commonStock = Number(activeVariant?.commonStock) || 0;
  const stockOfSize = (s) => (isCommon ? commonStock : Number(s?.stock) || 0);
  const sizeStock = (size) => stockOfSize(activeVariant?.sizes?.find((s) => s.size === size));

  // Per-size pricing: a size may carry its own price, otherwise the variant price applies.
  const variantPrice = Number(activeVariant?.price) || 0;
  const priceOfSize = (s) => (Number(s?.price) > 0 ? Number(s.price) : variantPrice);
  const showSizePrices = !!activeVariant?.sizes?.some((s) => priceOfSize(s) !== variantPrice);

  const hasColors = variants?.some((v) => v.color && v.color.trim());
  const hasSizeChart = !hideSizes && Array.isArray(sizeChartImages) && sizeChartImages.length > 0;
  const groups = Array.isArray(optionGroups) ? optionGroups.filter((g) => g?.name && g.choices?.length) : [];

  return (
    <div className="space-y-6">

      {/* Color selector */}
      {hasColors && (
        <div>
          <p className="text-sm mb-2.5" style={{ color: INK_SOFT }}>
            Colour{' '}
            <span className="font-medium" style={{ color: INK }}>{activeVariant?.color}</span>
          </p>

          <div className="flex gap-2.5 flex-wrap">
            {variants.map((v) => {
              const isActive = activeVariant?._id === v._id;
              return (
                <button
                  key={v._id}
                  type="button"
                  onClick={() => onColorChange(v)}
                  title={v.color}
                  aria-label={v.color}
                  aria-pressed={isActive}
                  className="relative w-8 h-8 rounded-full transition-transform"
                  style={{
                    backgroundColor: v.colorHex || '#ccc',
                    border: `1px solid ${INK}`, // thin dark border so pale colors stay visible
                    boxShadow: isActive ? `0 0 0 2px ${PAPER}, 0 0 0 3.5px ${PURPLE}` : 'none',
                    transform: isActive ? 'scale(1.08)' : 'scale(1)',
                  }}
                >
                  {isActive && (
                    <span
                      className="absolute inset-0 flex items-center justify-center text-white text-[11px] font-bold"
                      style={{ textShadow: '0 1px 2px rgba(0,0,0,0.4)' }}
                    >
                      ✓
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Size selector: hidden entirely for categories without sizes */}
      {!hideSizes && (
        <div>
          <p className="text-sm mb-2.5" style={{ color: INK_SOFT }}>Size</p>

          <div className="flex gap-2 flex-wrap">
            {activeVariant?.sizes?.map((s) => {
              const outOfStock = stockOfSize(s) <= 0;
              const active = activeSize === s.size;
              return (
                <button
                  key={s.size}
                  type="button"
                  disabled={outOfStock}
                  onClick={() => onSizeChange(s.size)}
                  className={`${showSizePrices ? 'min-w-[64px] h-[48px] px-3 flex flex-col items-center justify-center leading-tight' : 'min-w-[40px] h-[36px] px-2.5'} text-sm font-medium transition-colors`}
                  style={chipStyle({ active, disabled: outOfStock })}
                >
                  {s.size}
                  {showSizePrices && (
                    <span className="text-[11px] font-normal" style={{ opacity: 0.75 }}>
                      {formatINR(priceOfSize(s))}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {activeSize && sizeStock(activeSize) > 0 && sizeStock(activeSize) <= 5 && (
            <p className="mt-2.5 text-xs font-medium" style={{ color: PURPLE }}>
              Only {sizeStock(activeSize)} left in stock
            </p>
          )}
        </div>
      )}

      {/* Size guide / dimensions: resolved by the parent as product.sizeChart, falling back to
          category.sizeChart. Shown even when sizes are hidden, because bags and gifts
          without sizes still carry dimension photos. */}
      {(hasSizeChart || (hideSizes && Array.isArray(sizeChartImages) && sizeChartImages.length > 0)) && (
        <button
          type="button"
          onClick={onViewSizeChart}
          className="-mt-3 text-xs font-medium underline underline-offset-2"
          style={{ color: INK_SOFT }}
        >
          {hideSizes ? 'View dimensions' : 'View size guide'}
          {sizeChartImages.length > 1 ? ` (${sizeChartImages.length})` : ''}
        </button>
      )}

      {/* Customization groups (optionGroups) */}
      {groups.map((g) => (
        <OptionGroupSelector
          key={g.name}
          group={g}
          activeLabel={activeOptions?.[g.name] || ''}
          onChange={(label) => onOptionChange?.(g.name, label)}
          formatINR={formatINR}
        />
      ))}

      {/* Gift packaging: optional add-on */}
      <AddonSelector
        label="Gift Packaging"
        options={pantOptions}
        activeId={activePantId}
        onChange={onPantChange}
        formatINR={formatINR}
      />

      {/* Extra accessory: optional add-on */}
      <AddonSelector
        label="Extra Accessory"
        options={shawlOptions}
        activeId={activeShawlId}
        onChange={onShawlChange}
        formatINR={formatINR}
      />
    </div>
  );
}