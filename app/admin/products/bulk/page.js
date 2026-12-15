'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { X, UploadCloud, Loader2, Plus, Upload } from 'lucide-react';
import { INDIAN_STATES } from '@/lib/indianStates';
import OptionGroupsEditor from '@/components/OptionGroupsEditor';
// AddonOptionsEditor is exported from ProductForm.jsx so it can be reused here.
import { AddonOptionsEditor } from '@/components/admin/ProductForm';
import { uploadFile } from '@/lib/uploadFile';
import { NO_SIZE } from '@/lib/noSize';

// Design tokens: rose pink / champagne gold / maroon theme (same as ProductForm)
const INK = '#4A211B';
const INK_SOFT = '#8A625C';
const MAROON = '#702D24';
const ROSE = '#D96B91';
const WASH = '#FDF2F5';
const LINE = '#B76E79';
const PAPER = '#FFFFFF';

const inputStyle = {
  border: `1px solid ${LINE}`,
  borderRadius: '4px',
  padding: '8px 12px',
  fontSize: '14px',
  fontFamily: 'sans-serif',
  color: INK,
  background: PAPER,
  width: '100%',
  outline: 'none',
  marginTop: '4px',
};
const labelStyle = { fontSize: '12px', fontWeight: '500', color: INK_SOFT, fontFamily: 'sans-serif' };
const hintStyle = { fontSize: '11px', color: INK_SOFT, fontFamily: 'sans-serif', marginTop: '6px' };
const cardStyle = { background: PAPER, border: `1px solid ${LINE}`, borderRadius: '6px', padding: '20px', marginBottom: '16px' };
const sectionHeadStyle = {
  fontSize: '11px',
  fontWeight: '500',
  color: MAROON,
  textTransform: 'uppercase',
  letterSpacing: '0.14em',
  fontFamily: 'sans-serif',
  marginBottom: '12px',
};

// focus ring helper, spread onto inputs
const focusProps = {
  onFocus: (e) => (e.target.style.borderColor = MAROON),
  onBlur: (e) => (e.target.style.borderColor = LINE),
};

function emptyAddonOption() {
  return { name: '', image: '', price: '', stock: '', sku: '' };
}

export default function BulkAddProductsPage() {
  const router = useRouter();
  const [categories, setCategories] = useState([]);
  const [category, setCategory] = useState('');
  const [categorySizes, setCategorySizes] = useState([]);

  const [skuPrefix, setSkuPrefix] = useState(''); // e.g. "HB" -> HB001
  const [description, setDescription] = useState('');
  const [fabric, setFabric] = useState(''); // "Material" in the UI (key kept for the API)
  const [tags, setTags] = useState([]);
  const [weight, setWeight] = useState(''); // grams, one piece (required)
  const [price, setPrice] = useState('');
  const [compareAtPrice, setCompareAtPrice] = useState('');
  const [color, setColor] = useState('');
  const [colorHex, setColorHex] = useState('#D96B91');
  const [stockBySize, setStockBySize] = useState({});
  const [priceBySize, setPriceBySize] = useState({}); // blank = use default price

  // Stock type for size categories: 'size' = stock per size, 'common' = one shared pool per product
  const [stockMode, setStockMode] = useState('size');
  const [commonStock, setCommonStock] = useState('');
  const [commonSizes, setCommonSizes] = useState({});

  // Categories WITHOUT sizes: one stock / price for every product
  const [noSizeStock, setNoSizeStock] = useState('');
  const [noSizePrice, setNoSizePrice] = useState('');

  const [isReadyToShip, setIsReadyToShip] = useState(false);

  // Free shipping for every product in this batch: 'off' | 'all' | 'states'
  const [shipMode, setShipMode] = useState('off');
  const [freeStates, setFreeStates] = useState([]);

  // Customization groups + add-ons, applied to every product in the batch
  const [optionGroups, setOptionGroups] = useState([]);
  const [pantOptions, setPantOptions] = useState([]);   // Gift Packaging
  const [shawlOptions, setShawlOptions] = useState([]); // Extra Accessory

  const [sizeChart, setSizeChart] = useState([]); // "Size Guide / Dimensions"
  const [sizeChartUploading, setSizeChartUploading] = useState(false);
  const sizeChartFileRef = useRef();

  // Fallback for size categories that have no predefined sizes configured
  const [manualSizeName, setManualSizeName] = useState('');
  const [manualSizeStock, setManualSizeStock] = useState('');
  const [manualSizePrice, setManualSizePrice] = useState('');
  const [manualSizes, setManualSizes] = useState([]);

  const [files, setFiles] = useState([]);
  const [previews, setPreviews] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [uploadStatus, setUploadStatus] = useState('');
  const [result, setResult] = useState(null);

  useEffect(() => {
    fetch('/api/categories')
      .then((r) => r.json())
      .then((d) => setCategories(d.categories || []))
      .catch(() => toast.error('Failed to load categories'));
  }, []);

  const selectedCategory = categories.find((c) => c._id === category);
  const hasSizes = selectedCategory ? selectedCategory.hasSizes !== false : true;
  const isCommonMode = hasSizes && stockMode === 'common';
  const titlePreview = (selectedCategory?.name || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '') || 'CATEGORY';

  useEffect(() => {
    const cat = categories.find((c) => c._id === category);
    const sizes = cat?.sizes || [];
    setCategorySizes(sizes);
    setStockBySize(Object.fromEntries(sizes.map((s) => [s, ''])));
    setPriceBySize(Object.fromEntries(sizes.map((s) => [s, ''])));
    setCommonSizes(Object.fromEntries(sizes.map((s) => [s, true])));
    setCommonStock('');
    setStockMode('size');
    setManualSizes([]);
    setManualSizeName('');
    setManualSizeStock('');
    setManualSizePrice('');
    setNoSizeStock('');
    setNoSizePrice('');
  }, [category, categories]);

  function toggleFreeState(st) {
    setFreeStates((prev) => (prev.includes(st) ? prev.filter((s) => s !== st) : [...prev, st]));
  }

  function handleFilesChange(e) {
    const selected = Array.from(e.target.files || []);
    setFiles((prev) => [...prev, ...selected]);
    setPreviews((prev) => [...prev, ...selected.map((f) => URL.createObjectURL(f))]);
    e.target.value = '';
  }

  function removeImage(idx) {
    setFiles((prev) => prev.filter((_, i) => i !== idx));
    setPreviews((prev) => prev.filter((_, i) => i !== idx));
  }

  function addManualSize() {
    const name = manualSizeName.trim().toUpperCase();
    if (!name) return toast.error('Enter a size name (e.g. Small, Large, Free Size)');
    if (manualSizes.some((s) => s.size === name)) return toast.error('That size is already added');
    // In per-size mode, stock is mandatory for every size that is added
    if (!isCommonMode && (manualSizeStock === '' || Number(manualSizeStock) < 0)) {
      return toast.error('Enter the stock for this size');
    }
    setManualSizes((prev) => [...prev, { size: name, stock: manualSizeStock || '0', price: manualSizePrice }]);
    setManualSizeName('');
    setManualSizeStock('');
    setManualSizePrice('');
  }

  function removeManualSize(name) {
    setManualSizes((prev) => prev.filter((s) => s.size !== name));
  }

  async function handleSizeChartFilesChange(e) {
    const selected = Array.from(e.target.files || []);
    if (selected.length === 0) return;
    setSizeChartUploading(true);
    try {
      const uploaded = [];
      for (const file of selected) {
        uploaded.push(await uploadFile(file, 'sizecharts'));
      }
      setSizeChart((prev) => [...prev, ...uploaded]);
      toast.success(`${uploaded.length} size guide image${uploaded.length > 1 ? 's' : ''} uploaded`);
    } catch (err) {
      toast.error(err.message || 'Failed to upload size guide');
    } finally {
      setSizeChartUploading(false);
      e.target.value = '';
    }
  }

  function removeSizeChartImage(idx) {
    setSizeChart((prev) => prev.filter((_, i) => i !== idx));
  }

  // Add-on list handlers (Gift Packaging / Extra Accessory)
  const addonSetters = { pantOptions: setPantOptions, shawlOptions: setShawlOptions };
  const addAddon = (field) => addonSetters[field]((l) => [...l, emptyAddonOption()]);
  const updateAddon = (field, idx, key, value) =>
    addonSetters[field]((l) => l.map((o, i) => (i === idx ? { ...o, [key]: value } : o)));
  const removeAddon = (field, idx) => addonSetters[field]((l) => l.filter((_, i) => i !== idx));

  const cleanAddons = (list) =>
    (list || [])
      .filter((o) => o.name?.trim())
      .map((o) => ({
        name: o.name.trim(),
        image: o.image || '',
        price: Number(o.price) || 0,
        stock: Number(o.stock) || 0,
        sku: o.sku || '',
      }));

  // blank / 0 => null => the default price is used for that size
  const toSizePrice = (v) => (v === '' || v == null || Number(v) <= 0 ? null : Number(v));

  async function handleSubmit(e) {
    e.preventDefault();
    setResult(null);

    // ── Mandatory: category, SKU, price, weight, stock, images ──
    if (!category) return toast.error('Select a category');
    if (!skuPrefix.trim()) return toast.error('Enter a SKU code (e.g. HB)');
    if (!price || Number(price) <= 0) return toast.error('Enter a valid price');
    if (!weight || Number(weight) <= 0) return toast.error('Enter a valid weight in grams');
    if (files.length === 0) return toast.error('Add at least one image');
    if (shipMode === 'states' && freeStates.length === 0) {
      return toast.error('Select at least one state for free shipping, or choose another option');
    }

    // Option groups: a type needs a name and at least one named choice
    const groupsToSave = (optionGroups || [])
      .map((g) => ({
        name: (g.name || '').trim(),
        required: g.required !== false,
        choices: (g.choices || [])
          .map((c) => ({ label: (c.label || '').trim(), price: Math.max(0, Number(c.price) || 0) }))
          .filter((c) => c.label),
      }))
      .filter((g) => g.name || g.choices.length);

    const badGroup = groupsToSave.find((g) => !g.name || g.choices.length === 0);
    if (badGroup) {
      return toast.error(
        !badGroup.name ? 'Every customization type needs a name' : `"${badGroup.name}" needs at least one choice`
      );
    }

    let sizes;
    if (hasSizes) {
      if (isCommonMode) {
        if (commonStock === '' || Number(commonStock) < 0) {
          return toast.error('Enter the common stock for each product');
        }
        const fromPredefined = categorySizes
          .filter((size) => commonSizes[size])
          .map((size) => ({ size, stock: 0, price: toSizePrice(priceBySize[size]) }));
        const fromManual = manualSizes.map((s) => ({ size: s.size, stock: 0, price: toSizePrice(s.price) }));
        sizes = [...fromPredefined, ...fromManual];

        if (sizes.length === 0) {
          if (categorySizes.length === 0) {
            return toast.error('This category has no sizes configured — add a size manually below, or set sizes on the category first.');
          }
          return toast.error('Select at least one size');
        }
      } else {
        const fromPredefined = Object.entries(stockBySize)
          .filter(([, stock]) => stock !== '')
          .map(([size, stock]) => ({ size, stock: Number(stock), price: toSizePrice(priceBySize[size]) }));
        const fromManual = manualSizes.map((s) => ({
          size: s.size,
          stock: Number(s.stock) || 0,
          price: toSizePrice(s.price),
        }));
        sizes = [...fromPredefined, ...fromManual];

        if (sizes.length === 0) {
          if (categorySizes.length === 0) {
            return toast.error('This category has no sizes configured — add a size manually below, or set sizes on the category first.');
          }
          return toast.error('Enter stock for at least one size');
        }
      }
    } else {
      if (noSizeStock === '' || Number(noSizeStock) < 0) {
        return toast.error('Enter the stock for each product');
      }
      sizes = [{ size: NO_SIZE, stock: Number(noSizeStock), price: toSizePrice(noSizePrice) }];
    }

    setSubmitting(true);
    try {
      // 1. Compress + upload every image first (browser -> Cloudflare R2); one product per URL
      const imageUrls = [];
      for (let i = 0; i < files.length; i++) {
        setUploadStatus(`Uploading image ${i + 1} of ${files.length}…`);
        try {
          imageUrls.push(await uploadFile(files[i], 'products'));
        } catch (err) {
          throw new Error(`Failed to upload ${files[i].name}: ${err.message}`);
        }
      }
      setUploadStatus('Creating products…');

      // 2. Create products in bulk
      const res = await fetch('/api/products/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category,
          skuPrefix,
          description,
          fabric, // sent as "fabric" (shown as "Material" in the UI)
          tags,
          weight: Math.max(0, Number(weight) || 0),
          price: Number(price),
          compareAtPrice: Number(compareAtPrice) || 0,
          color: color.trim(),
          colorHex,
          sizes,
          stockMode: isCommonMode ? 'common' : 'size',
          commonStock: isCommonMode ? Math.max(0, Number(commonStock) || 0) : 0,
          images: imageUrls,
          isReadyToShip,
          sizeChart,
          // Legacy clothing fields: no longer used, always sent empty
          sleeveOptions: [],
          zipOptions: [],
          optionGroups: groupsToSave,
          pantOptions: cleanAddons(pantOptions),   // Gift Packaging
          shawlOptions: cleanAddons(shawlOptions), // Extra Accessory
          freeShipping: shipMode === 'all',
          freeShippingStates: shipMode === 'states' ? freeStates : [],
          // Discount UI is switched off (same as ProductForm); keep the shape for the API
          discount: { isActive: false, type: 'percent', value: 0, startsAt: null, endsAt: null },
        }),
      });

      let data;
      try {
        data = await res.json();
      } catch {
        throw new Error(`Server returned an unexpected response (status ${res.status})`);
      }
      if (!res.ok) throw new Error(data.error || `Bulk upload failed (status ${res.status})`);

      setResult(data);
      if (data.createdCount > 0) {
        toast.success(`${data.createdCount} product${data.createdCount > 1 ? 's' : ''} created`);
      }
      if (data.errors?.length) {
        toast.error(`${data.errors.length} item(s) skipped — see details below`);
      }
    } catch (err) {
      toast.error(err.message || 'Something went wrong');
    } finally {
      setSubmitting(false);
      setUploadStatus('');
    }
  }

  const radioRow = (name, items, current, setter) => (
    <div className="flex flex-wrap gap-4">
      {items.map(([val, text]) => (
        <label key={val} className="flex items-center gap-1.5 text-sm cursor-pointer" style={{ color: INK, fontFamily: 'sans-serif' }}>
          <input
            type="radio"
            name={name}
            checked={current === val}
            onChange={() => setter(val)}
            style={{ accentColor: MAROON, width: '15px', height: '15px' }}
          />
          {text}
        </label>
      ))}
    </div>
  );

  return (
    <div className="max-w-3xl">
      <h1 style={{ fontSize: '22px', fontWeight: 700, color: MAROON, marginBottom: '4px' }}>Bulk Add Products</h1>
      <p style={{ fontSize: '14px', color: INK_SOFT, fontFamily: 'sans-serif', marginBottom: '24px' }}>
        One category, description, material, customization and add-on set applied to every product. Each image you
        upload becomes its own product — titles are generated automatically from the category, and SKUs from the code below.
      </p>

      <form onSubmit={handleSubmit} className="space-y-6">

        {/* Product details */}
        <div style={cardStyle}>
          <p style={sectionHeadStyle}>Product Details</p>
          <div style={{ height: '1px', background: LINE, marginBottom: '16px' }} />
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label style={labelStyle}>Category *</label>
              <select required style={inputStyle} value={category} onChange={(e) => setCategory(e.target.value)} {...focusProps}>
                <option value="">Select category...</option>
                {categories.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name}{c.hasSizes === false ? ' (no sizes)' : ''}
                  </option>
                ))}
              </select>
              {category && (
                <p style={hintStyle}>Titles auto-generate as {titlePreview}001, {titlePreview}002...</p>
              )}
              {selectedCategory && !hasSizes && (
                <p style={hintStyle}>This category has no sizes: just enter one stock / price below.</p>
              )}
            </div>

            <div>
              <label style={labelStyle}>SKU code *</label>
              <input
                required
                style={inputStyle}
                value={skuPrefix}
                onChange={(e) => setSkuPrefix(e.target.value)}
                placeholder="e.g. HB (Handbag)"
                {...focusProps}
              />
              <p style={hintStyle}>
                SKUs auto-generate as {skuPrefix ? skuPrefix.toUpperCase() : 'HB'}001, {skuPrefix ? skuPrefix.toUpperCase() : 'HB'}002...
              </p>
            </div>

            <div>
              <label style={labelStyle}>Material</label>
              <input
                style={inputStyle}
                value={fabric}
                onChange={(e) => setFabric(e.target.value)}
                placeholder="e.g. Leather, Jute, Canvas, Resin, Wood"
                {...focusProps}
              />
            </div>

            <div>
              <label style={labelStyle}>Tags (comma separated)</label>
              <input
                style={inputStyle}
                placeholder="e.g. handmade, birthday, wedding gift"
                value={tags.join(', ')}
                onChange={(e) => setTags(e.target.value.split(',').map((t) => t.trim()).filter(Boolean))}
                {...focusProps}
              />
            </div>

            <div>
              <label style={labelStyle}>Default price ₹ *</label>
              <input
                required
                type="number"
                min="1"
                style={inputStyle}
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                {...focusProps}
              />
              <p style={hintStyle}>
                {hasSizes ? "Used for every size that doesn't have its own price below." : 'Price of every product in this batch.'}
              </p>
            </div>

            <div>
              <label style={labelStyle}>Compare-at price ₹ (optional)</label>
              <input type="number" style={inputStyle} value={compareAtPrice} onChange={(e) => setCompareAtPrice(e.target.value)} {...focusProps} />
            </div>

            <div>
              <label style={labelStyle}>Colour (optional)</label>
              <div className="flex gap-2">
                <input
                  style={inputStyle}
                  placeholder="Colour name (e.g. Tan Brown)"
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                  {...focusProps}
                />
                <input
                  type="color"
                  style={{ ...inputStyle, padding: '4px', height: '40px', width: '56px', flexShrink: 0 }}
                  value={colorHex}
                  onChange={(e) => setColorHex(e.target.value)}
                />
              </div>
            </div>

            <div>
              <label style={labelStyle}>Weight (grams, one piece) *</label>
              <input
                required
                type="number"
                min="1"
                step="1"
                placeholder="e.g. 450 (weight of one piece, packed)"
                style={inputStyle}
                value={weight}
                onChange={(e) => setWeight(e.target.value)}
                {...focusProps}
              />
              <p style={hintStyle}>Applied to every product in this batch. Used for shipping.</p>
            </div>

            <div className="sm:col-span-2">
              <label style={labelStyle}>Description</label>
              <textarea
                style={{ ...inputStyle, resize: 'vertical' }}
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                {...focusProps}
              />
            </div>

            {/* Size guide / dimensions: shown for ALL categories */}
            <div className="sm:col-span-2">
              <label style={labelStyle}>
                Size Guide / Dimensions{' '}
                <span style={{ fontWeight: '400' }}>
                  (optional — applied to every product in this batch; falls back to the category's guide if left empty)
                </span>
              </label>
              <div className="grid grid-cols-4 sm:grid-cols-6 gap-3 mt-2">
                {sizeChart.map((url, idx) => (
                  <div key={idx} className="relative aspect-square overflow-hidden" style={{ borderRadius: '4px', border: `1px solid ${LINE}` }}>
                    <img src={url} alt="" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => removeSizeChartImage(idx)}
                      className="absolute top-1 right-1 w-5 h-5 rounded-full flex items-center justify-center"
                      style={{ background: 'rgba(112,45,36,0.8)', color: PAPER }}
                      aria-label="Remove size guide image"
                    >
                      <X size={12} />
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  disabled={sizeChartUploading}
                  onClick={() => sizeChartFileRef.current?.click()}
                  className="aspect-square flex flex-col items-center justify-center gap-1 disabled:opacity-50"
                  style={{ borderRadius: '4px', border: `1.5px dashed ${MAROON}`, background: WASH, color: MAROON, cursor: 'pointer' }}
                >
                  {sizeChartUploading ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />}
                  <span style={{ fontSize: '10px', fontFamily: 'sans-serif' }}>{sizeChartUploading ? 'Uploading…' : 'Add'}</span>
                </button>
              </div>
              <input ref={sizeChartFileRef} type="file" accept="image/*" multiple className="hidden" onChange={handleSizeChartFilesChange} />
            </div>

            {/* Customization options */}
            <div className="sm:col-span-2">
              <OptionGroupsEditor value={optionGroups} onChange={setOptionGroups} />
            </div>

            {/* Free shipping */}
            <div className="sm:col-span-2">
              <label style={labelStyle}>Free Shipping (applied to every product in this batch)</label>
              <div className="mt-2">
                {radioRow(
                  'bulkFreeShippingMode',
                  [
                    ['off', 'Normal shipping'],
                    ['all', 'Free in all states'],
                    ['states', 'Free only in selected states'],
                  ],
                  shipMode,
                  setShipMode
                )}
              </div>

              {shipMode === 'states' && (
                <div className="mt-3">
                  <div className="flex gap-4 mb-2" style={{ fontSize: '12px', fontFamily: 'sans-serif' }}>
                    <button type="button" style={{ color: MAROON, fontWeight: 500 }} onClick={() => setFreeStates([...INDIAN_STATES])}>
                      Select all
                    </button>
                    <button type="button" style={{ color: INK_SOFT, fontWeight: 500 }} onClick={() => setFreeStates([])}>
                      Clear
                    </button>
                    <span style={{ color: INK_SOFT }}>{freeStates.length} selected</span>
                  </div>
                  <div
                    className="grid sm:grid-cols-3 gap-x-4 gap-y-1.5 p-3 overflow-y-auto"
                    style={{ border: `1px solid ${LINE}`, borderRadius: '4px', maxHeight: '180px' }}
                  >
                    {INDIAN_STATES.map((st) => (
                      <label key={st} className="flex items-center gap-1.5 text-sm cursor-pointer" style={{ color: INK, fontFamily: 'sans-serif' }}>
                        <input
                          type="checkbox"
                          checked={freeStates.includes(st)}
                          onChange={() => toggleFreeState(st)}
                          style={{ accentColor: MAROON, width: '15px', height: '15px' }}
                        />
                        {st}
                      </label>
                    ))}
                  </div>
                </div>
              )}

              <p style={hintStyle}>
                A free-shipping product adds no weight to the shipping charge. If every item in the cart ships free, shipping is ₹0.
              </p>
            </div>

            {/* Ready to ship */}
            <div className="sm:col-span-2">
              <label className="flex items-center gap-2 text-sm cursor-pointer w-fit" style={{ color: INK_SOFT, fontFamily: 'sans-serif' }}>
                <input
                  type="checkbox"
                  checked={isReadyToShip}
                  onChange={(e) => setIsReadyToShip(e.target.checked)}
                  style={{ accentColor: MAROON, width: '15px', height: '15px' }}
                />
                Mark all products in this batch as "Ready to Ship"
              </label>
            </div>
          </div>
        </div>

        {/* Stock & price: category WITHOUT sizes */}
        {category && !hasSizes && (
          <div style={cardStyle}>
            <p style={sectionHeadStyle}>Stock &amp; Price</p>
            <p style={{ ...hintStyle, marginTop: 0, marginBottom: '12px' }}>
              This category has no sizes. Applies to every product in this batch. Leave the price blank to use the default price above.
            </p>
            <div className="flex flex-wrap gap-3">
              <div>
                <label style={labelStyle}>Stock *</label>
                <input
                  required
                  type="number"
                  min="0"
                  placeholder="e.g. 10"
                  style={{ ...inputStyle, width: '110px' }}
                  value={noSizeStock}
                  onChange={(e) => setNoSizeStock(e.target.value)}
                  {...focusProps}
                />
              </div>
              <div>
                <label style={labelStyle}>Price ₹ (optional)</label>
                <input
                  type="number"
                  min="0"
                  placeholder="default"
                  style={{ ...inputStyle, width: '150px' }}
                  value={noSizePrice}
                  onChange={(e) => setNoSizePrice(e.target.value)}
                  {...focusProps}
                />
              </div>
            </div>
          </div>
        )}

        {/* Stock type (size categories only) */}
        {category && hasSizes && (
          <div style={cardStyle}>
            <p style={sectionHeadStyle}>Stock Type</p>
            {radioRow(
              'bulkStockMode',
              [
                ['size', 'Stock per size'],
                ['common', 'Common stock (shared by all sizes)'],
              ],
              stockMode,
              setStockMode
            )}

            {isCommonMode && (
              <div className="mt-3 p-3" style={{ border: `1px solid ${LINE}`, borderRadius: '4px', background: WASH }}>
                <label style={labelStyle}>Common stock (per product) *</label>
                <input
                  required
                  type="number"
                  min="0"
                  placeholder="e.g. 50"
                  style={{ ...inputStyle, maxWidth: '260px' }}
                  value={commonStock}
                  onChange={(e) => setCommonStock(e.target.value)}
                  {...focusProps}
                />
                <p style={hintStyle}>
                  Every product in this batch gets this one stock. Customers still pick a size, but each order is
                  deducted from this common stock.
                </p>
              </div>
            )}

            {/* Predefined sizes from the category */}
            {categorySizes.length > 0 && (
              <div className="mt-4">
                <p style={{ ...labelStyle, marginBottom: '2px' }}>
                  {isCommonMode ? 'Sizes offered & price' : 'Sizes, Stock & Price'} (applies to every product)
                </p>
                <p style={{ ...hintStyle, marginTop: 0, marginBottom: '8px' }}>
                  {isCommonMode ? 'Tick the sizes customers can choose. ' : 'Enter stock for each size you offer. '}
                  Leave a size's price blank to use the default price above.
                </p>
                <div className="flex flex-wrap gap-x-5 gap-y-3">
                  {categorySizes.map((size) => (
                    <div key={size} className="flex items-center gap-2">
                      {isCommonMode ? (
                        <label className="flex items-center gap-1.5 text-xs font-semibold w-16 cursor-pointer" style={{ color: INK, fontFamily: 'sans-serif' }}>
                          <input
                            type="checkbox"
                            checked={!!commonSizes[size]}
                            onChange={(e) => setCommonSizes((prev) => ({ ...prev, [size]: e.target.checked }))}
                            style={{ accentColor: MAROON, width: '15px', height: '15px' }}
                          />
                          {size}
                        </label>
                      ) : (
                        <>
                          <span className="text-xs font-semibold w-10" style={{ color: INK, fontFamily: 'sans-serif' }}>{size}</span>
                          <input
                            type="number"
                            min="0"
                            placeholder="Stock *"
                            style={{ ...inputStyle, marginTop: 0, width: '90px' }}
                            value={stockBySize[size] ?? ''}
                            onChange={(e) => setStockBySize((prev) => ({ ...prev, [size]: e.target.value }))}
                            {...focusProps}
                          />
                        </>
                      )}
                      <input
                        type="number"
                        min="0"
                        placeholder="Price ₹"
                        style={{ ...inputStyle, marginTop: 0, width: '100px' }}
                        value={priceBySize[size] ?? ''}
                        onChange={(e) => setPriceBySize((prev) => ({ ...prev, [size]: e.target.value }))}
                        {...focusProps}
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Fallback: category has no sizes listed */}
            {categorySizes.length === 0 && (
              <div className="mt-4 p-3" style={{ border: `1px solid ${LINE}`, borderRadius: '4px', background: WASH }}>
                <p style={{ ...labelStyle, color: INK }}>No sizes configured for this category</p>
                <p style={{ ...hintStyle, marginTop: '2px', marginBottom: '12px' }}>
                  Add sizes here for this batch, or set sizes on the category (or switch off "This category has sizes") so this shows automatically next time.
                </p>

                <div className="flex flex-wrap items-end gap-2 mb-3">
                  <div>
                    <label style={labelStyle}>Size</label>
                    <input
                      placeholder="e.g. Small, Large, Free Size"
                      style={{ ...inputStyle, width: '170px' }}
                      value={manualSizeName}
                      onChange={(e) => setManualSizeName(e.target.value)}
                      {...focusProps}
                    />
                  </div>
                  {!isCommonMode && (
                    <div>
                      <label style={labelStyle}>Stock *</label>
                      <input
                        type="number"
                        min="0"
                        placeholder="0"
                        style={{ ...inputStyle, width: '90px' }}
                        value={manualSizeStock}
                        onChange={(e) => setManualSizeStock(e.target.value)}
                        {...focusProps}
                      />
                    </div>
                  )}
                  <div>
                    <label style={labelStyle}>Price ₹ (optional)</label>
                    <input
                      type="number"
                      min="0"
                      placeholder="default"
                      style={{ ...inputStyle, width: '120px' }}
                      value={manualSizePrice}
                      onChange={(e) => setManualSizePrice(e.target.value)}
                      {...focusProps}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={addManualSize}
                    className="flex items-center gap-1 text-sm px-3 py-2"
                    style={{ background: PAPER, color: MAROON, border: `1px solid ${MAROON}`, borderRadius: '4px', fontFamily: 'sans-serif', cursor: 'pointer' }}
                  >
                    <Plus size={14} /> Add
                  </button>
                </div>

                {manualSizes.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {manualSizes.map((s) => (
                      <span
                        key={s.size}
                        className="flex items-center gap-1 text-xs px-2 py-1"
                        style={{ background: PAPER, border: `1px solid ${LINE}`, borderRadius: '999px', color: INK, fontFamily: 'sans-serif' }}
                      >
                        {isCommonMode ? s.size : `${s.size}: ${s.stock}`}
                        {Number(s.price) > 0 ? ` · ₹${s.price}` : ''}
                        <button type="button" onClick={() => removeManualSize(s.size)} aria-label="Remove size">
                          <X size={12} />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Gift Packaging Options (pantOptions) */}
        <AddonOptionsEditor
          title="Gift Packaging Options"
          nameHint="Name (e.g. Gift Box, Gift Bag, Ribbon Wrap)"
          options={pantOptions}
          onAdd={() => addAddon('pantOptions')}
          onUpdate={(idx, key, value) => updateAddon('pantOptions', idx, key, value)}
          onRemove={(idx) => removeAddon('pantOptions', idx)}
        />

        {/* Extra Accessory Options (shawlOptions) */}
        <AddonOptionsEditor
          title="Extra Accessory Options"
          nameHint="Name (e.g. Keychain, Strap, Matching Pouch)"
          options={shawlOptions}
          onAdd={() => addAddon('shawlOptions')}
          onUpdate={(idx, key, value) => updateAddon('shawlOptions', idx, key, value)}
          onRemove={(idx) => removeAddon('shawlOptions', idx)}
        />

        {/* Images */}
        <div style={cardStyle}>
          <p style={sectionHeadStyle}>Images ({files.length} selected — one product per image)</p>
          <label
            className="flex flex-col items-center justify-center gap-2 py-8 cursor-pointer"
            style={{ border: `1.5px dashed ${MAROON}`, borderRadius: '6px', background: WASH, color: MAROON, fontFamily: 'sans-serif' }}
          >
            <UploadCloud size={22} />
            <span className="text-sm">Click to select images</span>
            <input type="file" accept="image/*" multiple onChange={handleFilesChange} className="hidden" />
          </label>

          {previews.length > 0 && (
            <div className="grid grid-cols-4 sm:grid-cols-6 gap-3 mt-4">
              {previews.map((src, idx) => (
                <div key={idx} className="relative aspect-square overflow-hidden" style={{ borderRadius: '4px', border: `1px solid ${LINE}` }}>
                  <img src={src} alt="" className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={() => removeImage(idx)}
                    className="absolute top-1 right-1 w-5 h-5 rounded-full flex items-center justify-center"
                    style={{ background: 'rgba(112,45,36,0.8)', color: PAPER }}
                    aria-label="Remove image"
                  >
                    <X size={12} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full sm:w-auto px-8 py-3 font-semibold text-sm flex items-center justify-center gap-2"
          style={{
            background: ROSE,
            color: PAPER,
            border: 'none',
            borderRadius: '4px',
            fontFamily: 'sans-serif',
            letterSpacing: '0.02em',
            cursor: submitting ? 'not-allowed' : 'pointer',
            opacity: submitting ? 0.6 : 1,
          }}
        >
          {submitting && <Loader2 size={16} className="animate-spin" />}
          {submitting
            ? uploadStatus || 'Creating products...'
            : `Create ${files.length || ''} Product${files.length === 1 ? '' : 's'}`}
        </button>
      </form>

      {result && (
        <div style={{ ...cardStyle, marginTop: '24px', fontFamily: 'sans-serif', fontSize: '14px', color: INK }}>
          <p style={{ fontWeight: 500, marginBottom: '8px' }}>{result.createdCount} product(s) created.</p>
          {result.errors?.length > 0 && (
            <div style={{ color: INK_SOFT }}>
              <p style={{ fontWeight: 500, color: MAROON, marginBottom: '4px' }}>Skipped:</p>
              <ul className="list-disc pl-5 space-y-0.5">
                {result.errors.map((e, i) => (
                  <li key={i}>{e.name}: {e.error}</li>
                ))}
              </ul>
            </div>
          )}
          <button onClick={() => router.push('/admin/products')} className="mt-3 underline text-sm" style={{ color: MAROON }}>
            Go to product list
          </button>
        </div>
      )}
    </div>
  );
}