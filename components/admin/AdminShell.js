'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard, Package, ListTree, ShoppingCart, Boxes, Image as ImageIcon, Sparkles, BellRing,
  Clapperboard, Star, Ticket, Layers, FileBarChart, Settings as SettingsIcon, Menu, X, LogOut, Percent,
  Receipt
} from 'lucide-react';

// Theme: rose pink / champagne gold / maroon (keep in sync with the homepage)
const INK = '#4A211B';                     // Dark Brown: primary text
const INK_SOFT = '#8A5F58';                // muted brown: secondary text
const ROSE = '#D96B91';                    // Rose Pink: active nav item
const GOLD = '#D4AF37';                    // Champagne Gold: active item accent bar
const MAROON = '#702D24';                  // Deep Maroon: brand name
const PAPER = '#FDF2F5';                   // Soft Pink: main content background
const CARD = '#FFFFFF';                    // Pure White: sidebar, mobile topbar
const LINE = 'rgba(183, 110, 121, 0.35)';  // Rose Gold at 35%: borders / dividers
const FONT_SERIF = "Georgia, 'Times New Roman', serif";

// Inactive nav rows: muted brown, blush fill + dark brown text on hover
const navIdle =
  'text-[#8A5F58] hover:bg-[#F8DDE6] hover:text-[#4A211B]';

const NAV = [
  { href: '/admin',            label: 'Dashboard',       icon: LayoutDashboard },
  { href: '/admin/products',   label: 'Products',        icon: Package },
  // { href: '/admin/discounts',  label: 'Discounts',       icon: Percent },
  { href: '/admin/categories', label: 'Categories',      icon: ListTree },
  { href: '/admin/orders',     label: 'Orders',          icon: ShoppingCart },
  // { href: '/admin/invoices',   label: 'Invoices',        icon: Receipt },
  { href: '/admin/inventory',  label: 'Inventory',       icon: Boxes },
  // { href: '/admin/notify',     label: 'Notify Requests', icon: BellRing },
  // { href: '/admin/combos',     label: 'Combo Offers',    icon: Layers },
  { href: '/admin/banners',    label: 'Banners',         icon: ImageIcon },
  // { href: '/admin/reels',      label: 'Shop by Reels',   icon: Clapperboard },
  // { href: '/admin/reviews',    label: 'Reviews',         icon: Star },
  // { href: '/admin/coupons',    label: 'Coupons',         icon: Ticket },
  // { href: '/admin/reports',    label: 'Sales Reports',   icon: FileBarChart },
  // { href: '/admin/cofounder',  label: 'AI Cofounder',    icon: Sparkles },
  { href: '/admin/settings',   label: 'Settings',        icon: SettingsIcon },
];

export default function AdminShell({ admin, children }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();

  async function logout() {
    try {
      await fetch('/api/admin/logout', { method: 'POST' });
    } finally {
      router.push('/admin/login');
    }
  }

  return (
    <div className="min-h-screen flex" style={{ background: PAPER }}>
      {/* Mobile overlay */}
      {open && (
        <div
          className="fixed inset-0 z-40 lg:hidden"
          style={{ background: 'rgba(74,33,27,0.45)' }}
          onClick={() => setOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed lg:static z-50 inset-y-0 left-0 w-64 transform transition-transform lg:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
        style={{
          background: CARD,
          borderRight: `1px solid ${LINE}`,
        }}
      >
        {/* Sidebar header */}
        <div
          className="flex items-center justify-between px-5 py-4"
          style={{ borderBottom: `1px solid ${LINE}` }}
        >
          <div className="flex flex-col leading-tight">
            <span className="font-medium text-base" style={{ color: MAROON, fontFamily: FONT_SERIF }}>
              Mithraa Enterprises
            </span>
            <span
              className="text-[10px] tracking-widest uppercase mt-0.5"
              style={{ color: INK_SOFT }}
            >
              Admin Panel
            </span>
          </div>
          <button
            className="lg:hidden"
            onClick={() => setOpen(false)}
            style={{ color: INK_SOFT }}
            aria-label="Close menu"
          >
            <X size={20} />
          </button>
        </div>

        {/* Nav links */}
        <nav className="p-3 space-y-0.5 overflow-y-auto h-[calc(100vh-65px)]">
          {NAV.map(({ href, label, icon: Icon }) => {
            const active = pathname === href || (href !== '/admin' && pathname.startsWith(href));
            return (
              <Link
                key={href}
                href={href}
                onClick={() => setOpen(false)}
                aria-current={active ? 'page' : undefined}
                className={`flex items-center gap-3 px-3 py-2.5 text-sm font-medium transition-colors ${active ? '' : navIdle}`}
                style={{
                  borderRadius: '4px',
                  ...(active && {
                    background: ROSE,
                    color: CARD,
                    // thin gold bar on the active item
                    boxShadow: `inset 3px 0 0 ${GOLD}`,
                  }),
                }}
              >
                <Icon size={17} />
                {label}
              </Link>
            );
          })}

          {/* Divider */}
          <div className="my-3" style={{ height: '1px', background: LINE }} />

          {/* Logout */}
          <button
            onClick={logout}
            className={`flex items-center gap-3 px-3 py-2.5 text-sm font-medium w-full transition-colors ${navIdle}`}
            style={{ borderRadius: '4px' }}
          >
            <LogOut size={17} /> Logout
          </button>
        </nav>
      </aside>

      {/* Main content area */}
      <div className="flex-1 min-w-0">
        {/* Mobile topbar */}
        <header
          className="lg:hidden sticky top-0 z-30 flex items-center gap-3 px-4 py-3"
          style={{
            background: CARD,
            borderBottom: `1px solid ${LINE}`,
          }}
        >
          <button onClick={() => setOpen(true)} style={{ color: INK }} aria-label="Open menu">
            <Menu size={22} />
          </button>
          <span className="font-medium text-base" style={{ color: MAROON, fontFamily: FONT_SERIF }}>
            Mithraa Enterprises Admin
          </span>
        </header>

        <main className="p-4 sm:p-6 max-w-6xl" style={{ color: INK }}>{children}</main>
      </div>
    </div>
  );
}