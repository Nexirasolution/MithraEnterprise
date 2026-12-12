import { MapPin } from 'lucide-react';
import { Fraunces, Inter } from 'next/font/google';
import { dbConnect } from '@/lib/mongodb';
import Category from '@/models/Category';
import FooterLinks from './FooterLinks';

const display = Fraunces({ subsets: ['latin'], weight: ['400'], variable: '--font-display' });
const body = Inter({ subsets: ['latin'], weight: ['400', '500'], variable: '--font-body' });

// Business details
const STORE_NAME = 'Mithraa Enterprises';
const BRAND_NAME = 'Gifts & Crafts';
const PHONES = ['7708213567'];
const EMAIL = 'mithraashopping@gmail.com';
const DEFAULT_WHATSAPP = '917708213567';

// Social links. Only plain data here: the icons are mapped by `key` inside FooterLinks
// (icon components can't be passed from a server component to a client component).
const SOCIALS = [
  { key: 'instagram', label: 'Instagram', href: 'https://www.instagram.com/mithraa_enterprises' },
];

// Theme: rose pink / champagne gold.
// Keep BG in sync with CouponMarquee and Navbar. Keep the rest in sync with FooterLinks.
const BG = '#702D24';
const ACCENT = '#F5E6A8';
const TEXT = '#FDF2F5';
const TEXT_SOFT = 'rgba(253,242,245,0.8)';
const LINE = 'rgba(253,242,245,0.2)';

async function getCategories() {
  await dbConnect();
  const categories = await Category.find({}).select('name slug').lean();
  return JSON.parse(JSON.stringify(categories));
}

export default async function Footer() {
  const whatsapp = process.env.NEXT_PUBLIC_WHATSAPP || DEFAULT_WHATSAPP;
  const categories = await getCategories();

  const quickLinks = [
    { label: 'Home', href: '/' },
    { label: 'Shop', href: '/products' },
    { label: 'Wishlist', href: '/wishlist' },
    // { label: 'Contact', href: '/contact' },
  ];

  return (
    <footer className={`${body.className} relative`} style={{ background: BG }}>
      <div className="max-w-7xl mx-auto px-4 py-14 grid grid-cols-1 sm:grid-cols-12 gap-10 sm:gap-8">

        {/* Brand column */}
        <div className="sm:col-span-4">
          <h3 className={`${display.className} text-2xl leading-tight`} style={{ color: TEXT, fontWeight: 400 }}>
            {STORE_NAME}
          </h3>
          <p className="text-[11px] font-normal tracking-wide mb-4" style={{ color: ACCENT }}>
            {BRAND_NAME}
          </p>

          <p className="flex items-start gap-1.5 text-xs leading-relaxed" style={{ color: TEXT_SOFT }}>
            <MapPin size={13} className="shrink-0 mt-0.5" style={{ color: ACCENT }} />
            <span>
              1/115, East Street, Veeramanickam,<br />
              Tiruchendur, Tuticorin
            </span>
          </p>

          <p className="inline-flex items-center gap-1.5 mt-4 text-[11px] font-normal tracking-wide" style={{ color: TEXT_SOFT }}>
            <span className="w-1.5 h-1.5 rounded-full" style={{ background: ACCENT }} />
            Online sales only
          </p>
        </div>

        {/* Shop / Quick Links / Connect: accordion on mobile, columns on desktop */}
        <FooterLinks
          // categories={categories}
          quickLinks={quickLinks}
          whatsapp={whatsapp}
          socials={SOCIALS}
          phones={PHONES}
          email={EMAIL}
        />
      </div>

      {/* Bottom bar */}
      <div style={{ borderTop: `1px solid ${LINE}` }}>
        {/* Extra bottom padding on phones keeps the text clear of the floating WhatsApp button */}
        <div className="max-w-7xl mx-auto px-4 pt-5 pb-24 sm:py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-center sm:text-left">
          <p className="text-[11px]" style={{ color: TEXT_SOFT }}>
            © {new Date().getFullYear()} {STORE_NAME}. All rights reserved.
          </p>

          <a
            href="https://www.nexirasolution.in"
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1.5 text-[11px] transition-opacity hover:opacity-75"
            style={{ color: TEXT_SOFT }}
          >
            Designed and developed by
            <span className="font-medium text-[11px] tracking-wide" style={{ color: ACCENT }}>
              Nexira Solution
            </span>
          </a>
        </div>
      </div>
    </footer>
  );
}