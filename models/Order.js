import mongoose from 'mongoose';

// Snapshot of a chosen add-on at the time of order, so historical orders
// stay accurate even if the product's options change/get deleted later.
const AddonSelectionSchema = new mongoose.Schema(
  {
    optionId: { type: mongoose.Schema.Types.ObjectId, default: null },
    name: { type: String, default: '' },
    image: { type: String, default: '' },
    price: { type: Number, default: 0 },
    sku: { type: String, default: '' }
  },
  { _id: false }
);

// Snapshot of an admin-defined option pick (e.g. Sleeve Type: Full Sleeve).
const CustomSelectionSchema = new mongoose.Schema(
  {
    group: { type: String, default: '' },
    choice: { type: String, default: '' },
    price: { type: Number, default: 0 }
  },
  { _id: false }
);

// Snapshot of a color-pack's contents (pack size + how many of each color/size).
const PackDetailsSchema = new mongoose.Schema(
  {
    packSize: { type: Number },
    size: { type: String, default: '' },
    colors: [
      {
        _id: false,
        name: { type: String },
        size: { type: String, default: '' },
        qty: { type: Number }
      }
    ]
  },
  { _id: false }
);

const OrderItemSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
    comboId: { type: mongoose.Schema.Types.ObjectId, ref: 'Combo', default: null },
    isCombo: { type: Boolean, default: false },
    name: String,
    sku: { type: String, default: '' },
    image: String,
    color: String,
    size: String,
    // Legacy fixed options (old products)
    sleeveType: { type: String, default: '' },
    zipType: { type: String, default: '' },
    // Admin-defined option groups picked by the customer
    customSelections: { type: [CustomSelectionSchema], default: [] },
    // null when the customer picked "None" (no pant / no shawl)
    pantOption: { type: AddonSelectionSchema, default: null },
    shawlOption: { type: AddonSelectionSchema, default: null },
    // Only set for color-pack combo lines
    packDetails: { type: PackDetailsSchema, default: null },
    price: Number, // unit price INCLUDING pant/shawl add-ons and option extras
    priceSource: { type: String, enum: ['regular', 'discount'], default: 'regular' },
    qty: Number
  },
  { _id: false }
);

const OrderSchema = new mongoose.Schema(
  {
    orderNumber: { type: String, required: true, unique: true },
    items: [OrderItemSchema],
    customer: {
      name: String,
      phone: String,
      email: String
    },
    shippingAddress: {
      line1: String,
      line2: String,
      city: String,
      state: String,
      pincode: String,
      landmark: String
    },
    subtotal: Number,
    discount: { type: Number, default: 0 },
    couponCode: { type: String, default: '' },
    shippingFee: { type: Number, default: 0 },
    total: Number,
    // 'admin' = placed by the admin from checkout (payment handled outside the site)
    paymentMethod: { type: String, enum: ['razorpay', 'cod', 'admin'], default: 'razorpay' },
    placedByAdmin: { type: Boolean, default: false },
    paymentStatus: { type: String, enum: ['pending', 'paid', 'failed', 'refunded'], default: 'pending' },
    // unique + sparse: COD orders have no razorpayOrderId (many nulls allowed),
    // but two orders can never share the same real Razorpay order id —
    // this is what makes the webhook/client-path race safe.
    razorpayOrderId: { type: String, unique: true, sparse: true },
    razorpayPaymentId: String,
    status: {
      type: String,
      enum: ['placed', 'confirmed', 'packed', 'shipped', 'delivered', 'cancelled', 'returned'],
      default: 'placed'
    },
    courier: {
      partner: { type: String, default: '' },
      trackingId: { type: String, default: '' },
      awbNumber: { type: String, default: '' },
      by: { type: String, default: '' },        // courier login email
      charge: { type: Number, default: 0 },     // price to pay the courier
      paid: { type: Boolean, default: false },  // has the courier been paid?
      shippedAt: { type: Date, default: null },
      paidAt: { type: Date, default: null }
    },
    notes: { type: String, default: '' }
  },
  { timestamps: true }
);

// In dev, Next.js hot-reload keeps Mongoose's model registry alive across saves,
// so schema changes are silently ignored until the server restarts. Force a
// fresh compile outside production (same pattern as the Product model).
if (process.env.NODE_ENV !== 'production' && mongoose.models.Order) {
  delete mongoose.models.Order;
}

export default mongoose.models.Order || mongoose.model('Order', OrderSchema);
