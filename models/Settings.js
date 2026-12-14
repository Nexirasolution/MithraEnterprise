// models/Settings.js  (FULL FILE)
import mongoose from 'mongoose';

// Per-state shipping override. A null / empty field means "use the global value".
const StateShippingSchema = new mongoose.Schema(
  {
    state: { type: String, required: true },
    enabled: { type: Boolean, default: true }, // false = we don't deliver here
    weightSlabs: { type: [Number], default: [] }, // own price chart; empty = "other states" chart
    extraPerKg: { type: Number, default: null }, // ₹ per extra kg above the chart
    pricePerKg: { type: Number, default: null }, // legacy
    defaultShippingCharge: { type: Number, default: null }, // legacy
    freeShippingAbove: { type: Number, default: null }
  },
  { _id: false }
);

// One YouTube live / video slot (Yesterday, Today or Tomorrow).
const LiveSlotSchema = new mongoose.Schema(
  {
    title: { type: String, default: '' },
    url: { type: String, default: '' } // any YouTube link; parsed by lib/youtube.js
  },
  { _id: false }
);

const LiveStreamsSchema = new mongoose.Schema(
  {
    yesterday: { type: LiveSlotSchema, default: () => ({}) },
    today: { type: LiveSlotSchema, default: () => ({}) },
    tomorrow: { type: LiveSlotSchema, default: () => ({}) }
  },
  { _id: false }
);

const SettingsSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true },
    storeName: { type: String },
    logo: { type: String },
    whatsapp: { type: String },
    instagram: { type: String },
    address: { type: String },

    // Weight-based shipping. See lib/shipping.js, the only place this is calculated.
    weightSlabs: { type: [Number], default: [] }, // "other states" chart: [0–1kg, 1–2kg, ...]
    extraPerKg: { type: Number, default: 0 }, // ₹ per extra kg above the chart
    weightPerPiece: { type: Number, default: 0 }, // grams, used when a product has no weight

    // Legacy fields, only used while no price chart has been saved.
    shippingFee: { type: Number, default: 0 },
    pricePerKg: { type: Number, default: 0 },
    defaultShippingCharge: { type: Number, default: 0 },

    // Subtotal (₹) at or above which shipping is free. 0 = disabled.
    freeShippingAbove: { type: Number, default: 0 },

    // State-wise overrides plus a per-state "deliverable" switch.
    stateShipping: { type: [StateShippingSchema], default: [] },

    // YouTube live links shown on the homepage.
    liveStreams: { type: LiveStreamsSchema, default: () => ({}) },

    // Scrolling text strip at the top of the website.
    marquee: {
      enabled: { type: Boolean, default: true },
      messages: { type: [String], default: [] }
    },

    seoTitle: { type: String },
    seoDescription: { type: String }
  },
  { timestamps: true }
);

export default mongoose.models.Settings || mongoose.model('Settings', SettingsSchema);