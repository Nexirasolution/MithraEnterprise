/**
 * Run with: npm run seed
 * Creates the first admin account, default categories,
 * and store settings. Safe to re-run:
 *  - Admin and categories are skipped if they already exist.
 *  - Old clothing categories from the previous store are hidden (not deleted).
 *  - Store settings are updated on every run so business info stays current.
 */
require('dotenv').config({ path: '.env' });
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const slugify = require('slugify');

async function main() {
  if (!process.env.MONGODB_URI) {
    console.error('Missing MONGODB_URI in .env. Add your MongoDB Atlas connection string first.');
    process.exit(1);
  }
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('Connected to MongoDB');

  const AdminSchema = new mongoose.Schema(
    { name: String, email: { type: String, unique: true }, passwordHash: String, role: String },
    { timestamps: true }
  );
  const CategorySchema = new mongoose.Schema(
    { name: String, slug: { type: String, unique: true }, image: String, description: String, sizes: [String], sortOrder: Number, isActive: Boolean },
    { timestamps: true }
  );
  const SettingsSchema = new mongoose.Schema({ key: { type: String, unique: true } }, { strict: false, timestamps: true });

  const Admin = mongoose.models.Admin || mongoose.model('Admin', AdminSchema);
  const Category = mongoose.models.Category || mongoose.model('Category', CategorySchema);
  const Settings = mongoose.models.Settings || mongoose.model('Settings', SettingsSchema);

  // 1. Admin account
  const email = (process.env.ADMIN_EMAIL || 'mithraashopping@gmail.com').toLowerCase();
  const existingAdmin = await Admin.findOne({ email });
  if (!existingAdmin) {
    const passwordHash = await bcrypt.hash(process.env.ADMIN_PASSWORD || 'ChangeMe123!', 10);
    await Admin.create({ name: 'Anandakrishnan', email, passwordHash, role: 'owner' });
    console.log(`Created admin account: ${email}`);
  } else {
    console.log('Admin account already exists, skipping.');
  }

  // 2. Categories (gift & craft shop: no clothing sizes)
  const categories = [
    { name: 'Gift Items', sizes: [] },
    { name: 'Personalised Gifts', sizes: [] },
    { name: 'Return Gifts', sizes: [] },
    { name: 'Handmade Crafts', sizes: [] },
    { name: 'Craft Supplies', sizes: [] },
    { name: 'Home Decor', sizes: [] },
    { name: 'Greeting Cards & Gift Wrap', sizes: [] },
    { name: 'Toys & Kids Gifts', sizes: [] }
  ];

  for (let i = 0; i < categories.length; i++) {
    const c = categories[i];
    const slug = slugify(c.name, { lower: true });
    const exists = await Category.findOne({ slug });
    if (!exists) {
      await Category.create({ ...c, slug, sortOrder: i, isActive: true });
      console.log(`Created category: ${c.name}`);
    }
  }

  // Hide the old clothing categories so they don't show on the site
  const oldClothingSlugs = [
    'salwar-set', 'rayon-umbrella-kurtis', 'side-open-kurtis',
    'umbrella-kurtis', 'nighties', 'innerwear', '2-piece-set'
  ];
  const hidden = await Category.updateMany(
    { slug: { $in: oldClothingSlugs }, isActive: { $ne: false } },
    { $set: { isActive: false } }
  );
  if (hidden.modifiedCount) console.log(`Hid ${hidden.modifiedCount} old clothing categories.`);

  // 3. Store settings (updated on every run)
  await Settings.findOneAndUpdate(
    { key: 'global' },
    {
      $set: {
        key: 'global',
        storeName: 'Mithraa Enterprises',
        ownerName: 'Anandakrishnan',
        tagline: 'Gifts & Crafts',
        whatsapp: '917708213567',
        phone: '7708213567',
        phone2: '',
        email: 'mithraashopping@gmail.com',
        instagram: '', // add your handle if you have one
        address: '1/115, East Street, Veeramanickam, Tiruchendur, Tuticorin',
        shippingFee: 49,
        freeShippingAbove: 999,
        seoTitle: 'Mithraa Enterprises | Gift & Craft Shop, Tiruchendur',
        seoDescription: 'Shop gifts, return gifts, handmade crafts, craft supplies and home decor from Mithraa Enterprises, East Street, Veeramanickam, Tiruchendur, Tuticorin.'
      },
      // Remove old Shea Fashions fields so they don't linger in the database
      $unset: { businessUnitOf: '', sheaFashionsPhone: '' }
    },
    { upsert: true, new: true }
  );
  console.log('Store settings created/updated.');

  console.log('\nSeed complete! Admin login:');
  console.log(`  Email: ${email}`);
  console.log(`  Password: ${process.env.ADMIN_PASSWORD || 'ChangeMe123!'}`);
  console.log('  URL: /admin/login\n');

  await mongoose.disconnect();
}

main().catch((e) => { console.error(e); process.exit(1); });