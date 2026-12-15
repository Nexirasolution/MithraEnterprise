'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { Cormorant_Garamond, Jost } from 'next/font/google';
import { Search, ShoppingBag, Menu, X, ClipboardList, Heart, Home, ChevronRight, ArrowRight } from 'lucide-react';
import { useCart } from './CartContext';
import { useWishlist } from './WhishlistContext';
import CouponMarquee from './CouponMarquee';

const STORE_NAME = 'Mithraa Enterprises';

// ── Fonts: elegant serif for display, clean geometric sans for UI ──
const display = Cormorant_Garamond({ subsets: ['latin'], weight: ['500', '600'], display: 'swap' });
const sans = Jost({ subsets: ['latin'], weight: ['400', '500', '600'], display: 'swap' });

// Palette: Rose Pink / Blush / Soft Pink / Champagne Gold / Maroon / Brown / Rose Gold
// Keep these tokens in sync with CouponMarquee.
const PRIMARY = '#D96B91';     // rose pink: primary, active
const BLUSH = '#F8DDE6';       // blush pink: hover surfaces
const PAPER = '#FDF2F5';       // soft pink: background
const GOLD = '#D4AF37';        // champagne gold: badges, underline accents
const MAROON = '#702D24';      // deep maroon: headings
const INK = '#4A211B';         // dark brown: text
const INK_FAINT = '#8A5E57';   // muted brown: secondary text
const WHITE = '#FFFFFF';       // cards
const LIGHT_GOLD = '#F5E6A8';  // light gold: highlights
const HAIRLINE = '#B76E79';    // rose gold: borders

const NAV_LINKS = [
  { href: '/', label: 'Home', icon: Home },
  { href: '/orders', label: 'My Orders', icon: ClipboardList },
];

// All animations live here so the component stays self-contained.
const styles = `
  @keyframes sf-drop   { from { opacity: 0; transform: translateY(-14px); } to { opacity: 1; transform: none; } }
  @keyframes sf-pop    { 0% { transform: scale(0); } 60% { transform: scale(1.3); } 100% { transform: scale(1); } }
  @keyframes sf-beat   { 0%,100% { transform: scale(1); } 25% { transform: scale(1.25); } 50% { transform: scale(.95); } 75% { transform: scale(1.12); } }
  @keyframes sf-shine  { from { transform: translateX(-120%) skewX(-20deg); } to { transform: translateX(260%) skewX(-20deg); } }

  .sf-header { animation: sf-drop .6s cubic-bezier(.22,1,.36,1) both; transition: background-color .35s ease, box-shadow .35s ease, border-color .35s ease; }

  /* Desktop links: gold underline grows from the left */
  .sf-link { position: relative; color: ${INK}; transition: color .25s ease; }
  .sf-link::after {
    content: ''; position: absolute; left: 0; right: 0; bottom: -7px; height: 1.5px; background: ${GOLD};
    transform: scaleX(0); transform-origin: right; transition: transform .4s cubic-bezier(.65,0,.35,1);
  }
  .sf-link:hover { color: ${PRIMARY}; }
  .sf-link:hover::after, .sf-link[data-active='true']::after { transform: scaleX(1); transform-origin: left; }
  .sf-link[data-active='true'] { color: ${MAROON}; }

  /* Round icon buttons: lift, tint and glow on hover */
  .sf-icon {
    /* no display here: it would override Tailwind's md:hidden */
    position: relative; border-radius: 9999px; color: ${INK}; background: rgba(255,255,255,.7); border: 1px solid ${HAIRLINE}55;
    transition: transform .25s ease, background-color .25s ease, color .25s ease, border-color .25s ease, box-shadow .25s ease;
  }
  .sf-icon:hover { background: ${BLUSH}; color: ${PRIMARY}; border-color: ${PRIMARY}; transform: translateY(-2px); box-shadow: 0 8px 18px -6px ${PRIMARY}80; }
  .sf-icon:active { transform: scale(.9); }
  .sf-icon:hover .sf-heart { animation: sf-beat .9s ease; }
  .sf-bag { transition: transform .3s ease; }
  .sf-icon:hover .sf-bag { transform: rotate(-10deg); }

  .sf-badge {
    position: absolute; top: -4px; right: -4px; min-width: 18px; height: 18px; padding: 0 4px;
    display: flex; align-items: center; justify-content: center; border-radius: 9999px;
    font-size: 10px; font-weight: 600; color: ${INK}; background: ${GOLD}; border: 2px solid ${WHITE};
    animation: sf-pop .45s cubic-bezier(.34,1.56,.64,1) both;
  }

  .sf-logo { transition: transform .4s ease; }
  .sf-logo:hover { transform: scale(1.05) rotate(-2deg); }

  /* Search panel: smooth height reveal */
  .sf-search { display: grid; grid-template-rows: 0fr; opacity: 0; transition: grid-template-rows .4s ease, opacity .3s ease; }
  .sf-search.open { grid-template-rows: 1fr; opacity: 1; }
  .sf-search-field { transition: border-color .25s ease, box-shadow .25s ease; }
  .sf-search-field:focus-within { border-color: ${PRIMARY}; box-shadow: 0 0 0 4px ${PRIMARY}22; }

  /* Mobile drawer: backdrop fade + panel slide + staggered items */
  .sf-drawer { visibility: hidden; transition: visibility 0s linear .5s; }
  .sf-drawer.open { visibility: visible; transition: visibility 0s; }
  .sf-backdrop { opacity: 0; transition: opacity .4s ease; }
  .sf-drawer.open .sf-backdrop { opacity: 1; }
  .sf-panel { transform: translateX(-100%); transition: transform .5s cubic-bezier(.22,1,.36,1); }
  .sf-drawer.open .sf-panel { transform: none; }
  .sf-item { opacity: 0; transform: translateX(-18px); transition: opacity .4s ease, transform .4s ease, background-color .25s ease, color .25s ease; }
  .sf-drawer.open .sf-item { opacity: 1; transform: none; transition-delay: calc(var(--i) * 70ms + 150ms), calc(var(--i) * 70ms + 150ms), 0s, 0s; }
  .sf-item:hover { background: ${BLUSH} !important; color: ${PRIMARY} !important; }
  .sf-chev { transition: transform .25s ease; }
  .sf-item:hover .sf-chev { transform: translateX(4px); }

  .sf-close { transition: transform .35s ease, color .25s ease; }
  .sf-close:hover { transform: rotate(90deg); color: ${PRIMARY} !important; }

  /* Light sweep across the search button on hover */
  .sf-shine { position: relative; overflow: hidden; }
  .sf-shine::after {
    content: ''; position: absolute; top: 0; bottom: 0; left: 0; width: 40%;
    background: linear-gradient(90deg, transparent, rgba(255,255,255,.45), transparent);
    transform: translateX(-120%) skewX(-20deg);
  }
  .sf-shine:hover::after { animation: sf-shine .8s ease; }

  @media (prefers-reduced-motion: reduce) {
    .sf-header, .sf-badge, .sf-icon:hover .sf-heart, .sf-shine:hover::after { animation: none !important; }
    .sf-header *, .sf-drawer, .sf-drawer * { transition-duration: 0s !important; transition-delay: 0s !important; }
  }
`;

function IconButton({ href, onClick, label, badge, children }) {
  const cls = 'sf-icon flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10';
  const badgeEl = badge > 0 && (
    // `key` re-mounts the badge when the count changes, so the pop animation replays
    <span key={badge} className="sf-badge">{badge > 9 ? '9+' : badge}</span>
  );
  return href ? (
    <Link href={href} className={cls} aria-label={label}>
      {children}
      {badgeEl}
    </Link>
  ) : (
    <button type="button" onClick={onClick} className={cls} aria-label={label}>
      {children}
      {badgeEl}
    </button>
  );
}

export default function Navbar() {
  const [query, setQuery] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const searchRef = useRef(null);

  const router = useRouter();
  const pathname = usePathname();
  const { count } = useCart();
  const { wishlist } = useWishlist();
  const wishlistCount = wishlist?.length || 0;

  const isActive = (href) => (href === '/' ? pathname === '/' : pathname?.startsWith(href));

  // Shrink the header and add a frosted background once the page scrolls
  // (hysteresis: on past 40px, off only back near the top, so it never flickers)
  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      setScrolled((prev) => (prev ? y > 4 : y > 40));
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Lock background scroll while the mobile drawer is open
  useEffect(() => {
    if (!menuOpen) return;
    const scrollY = window.scrollY;
    Object.assign(document.body.style, { position: 'fixed', top: `-${scrollY}px`, left: '0', right: '0', overflow: 'hidden' });
    return () => {
      Object.assign(document.body.style, { position: '', top: '', left: '', right: '', overflow: '' });
      window.scrollTo(0, scrollY);
    };
  }, [menuOpen]);

  // Close the drawer and search whenever the page changes
  useEffect(() => {
    setMenuOpen(false);
    setSearchOpen(false);
  }, [pathname]);

  // Focus the search field when it opens
  useEffect(() => {
    if (!searchOpen) return;
    const t = setTimeout(() => searchRef.current?.focus(), 150);
    return () => clearTimeout(t);
  }, [searchOpen]);

  // Escape closes search and the drawer
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setSearchOpen(false);
        setMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  function onSearch(e) {
    e.preventDefault();
    if (query.trim()) router.push(`/search?q=${encodeURIComponent(query.trim())}`);
    setSearchOpen(false);
  }

  const drawerItems = [
    ...NAV_LINKS,
    { href: '/wishlist', label: 'Wishlist', icon: Heart, badge: wishlistCount },
    { href: '/cart', label: 'Cart', icon: ShoppingBag, badge: count },
  ];

  return (
    <>
      {/* Injected raw: rendering CSS as a text child gets HTML-escaped on the
          server (quotes become &#x27;), which breaks rules and causes hydration errors */}
      <style dangerouslySetInnerHTML={{ __html: styles }} />
      <CouponMarquee />

      <header
        className={`sf-header sticky top-0 z-50 ${sans.className} ${scrolled ? 'backdrop-blur-md' : ''}`}
        style={{
          background: scrolled ? 'rgba(253,242,245,0.85)' : PAPER,
          borderBottom: `1px solid ${HAIRLINE}${scrolled ? '40' : '80'}`,
          boxShadow: scrolled ? '0 10px 30px -12px rgba(112,45,36,0.18)' : 'none',
        }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          {/* Mobile: [menu] [logo] [icons]   Desktop: [logo] [links] [icons] */}
          <div className="grid grid-cols-[1fr_auto_1fr] items-center">
            <button
              className="sf-icon flex md:hidden items-center justify-center w-9 h-9 justify-self-start"
              onClick={() => setMenuOpen(true)}
              aria-label="Open menu"
              aria-expanded={menuOpen}
            >
              <Menu size={18} strokeWidth={1.6} />
            </button>

            <Link href="/" className="sf-logo justify-self-center md:justify-self-start" aria-label={STORE_NAME}>
              {/* Fixed box + transform scale: the header height never changes while
                  scrolling, so the page doesn't jump */}
              <div
                className="relative w-16 h-16 md:w-20 md:h-20 rounded-full overflow-hidden transition-transform duration-500 ease-out"
                style={{ transform: scrolled ? 'scale(0.82)' : 'scale(1)' }}
              >
                <Image
                  src="/logo.png"
                  alt={STORE_NAME}
                  fill
                  sizes="(min-width: 768px) 80px, 64px"
                  className="object-contain"
                  priority
                />
              </div>
            </Link>

            <nav className="hidden md:flex items-center gap-10">
              {NAV_LINKS.map((l) => (
                <Link
                  key={l.href}
                  href={l.href}
                  data-active={isActive(l.href)}
                  className="sf-link text-[12.5px] font-medium tracking-[0.2em] uppercase"
                >
                  {l.label}
                </Link>
              ))}
            </nav>

            <div className="flex items-center gap-2 sm:gap-3 justify-self-end">
              <IconButton onClick={() => setSearchOpen((v) => !v)} label={searchOpen ? 'Close search' : 'Search'}>
                {searchOpen ? <X size={16} strokeWidth={1.6} /> : <Search size={16} strokeWidth={1.6} />}
              </IconButton>

              <IconButton href="/wishlist" label="Wishlist" badge={wishlistCount}>
                <Heart
                  size={16}
                  strokeWidth={1.6}
                  className="sf-heart"
                  style={wishlistCount ? { color: PRIMARY } : undefined}
                  fill={wishlistCount ? PRIMARY : 'none'}
                />
              </IconButton>

              <IconButton href="/cart" label="Cart" badge={count}>
                <ShoppingBag size={16} strokeWidth={1.6} className="sf-bag" />
              </IconButton>
            </div>
          </div>

          {/* Search: slides open below the bar */}
          <div className={`sf-search ${searchOpen ? 'open' : ''}`} aria-hidden={!searchOpen}>
            <div className="overflow-hidden">
              <form onSubmit={onSearch} className="pb-4 pt-1">
                <div
                  className="sf-search-field flex items-center gap-3 rounded-full pl-5 pr-1.5 py-1.5"
                  style={{ background: WHITE, border: `1px solid ${HAIRLINE}80` }}
                >
                  <Search size={16} strokeWidth={1.6} style={{ color: INK_FAINT }} />
                  <input
                    ref={searchRef}
                    tabIndex={searchOpen ? 0 : -1}
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search handbags, stationery, gifts..."
                    className="bg-transparent outline-none w-full text-sm"
                    style={{ color: INK }}
                  />
                  <button
                    type="submit"
                    tabIndex={searchOpen ? 0 : -1}
                    className="sf-shine shrink-0 flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold tracking-wider uppercase transition-colors bg-[#D96B91] hover:bg-[#C77A91] text-white"
                  >
                    Search <ArrowRight size={13} strokeWidth={2} />
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      </header>

      {/* Mobile drawer: slides in from the left over a fading backdrop */}
      <div className={`sf-drawer md:hidden fixed inset-0 z-[60] ${sans.className} ${menuOpen ? 'open' : ''}`} aria-hidden={!menuOpen}>
        <div
          className="sf-backdrop absolute inset-0"
          style={{ background: 'rgba(74,33,27,0.45)' }}
          onClick={() => setMenuOpen(false)}
        />

        <aside
          className="sf-panel absolute left-0 top-0 bottom-0 w-[86%] max-w-[360px] flex flex-col"
          style={{ background: PAPER, boxShadow: '20px 0 50px -20px rgba(112,45,36,0.35)' }}
          role="dialog"
          aria-modal="true"
          aria-label="Menu"
        >
          <div className="flex items-center justify-between px-6 py-4" style={{ borderBottom: `1px solid ${HAIRLINE}40` }}>
            <div className="flex items-center gap-3">
              <div className="relative w-12 h-12 rounded-full overflow-hidden">
                <Image src="/logo.png" alt="" fill sizes="48px" className="object-contain" />
              </div>
              <span className={`${display.className} text-[22px] font-semibold`} style={{ color: MAROON }}>
                {STORE_NAME}
              </span>
            </div>
            <button
              className="sf-close p-2 -mr-2"
              style={{ color: INK }}
              onClick={() => setMenuOpen(false)}
              aria-label="Close menu"
              tabIndex={menuOpen ? 0 : -1}
            >
              <X size={22} strokeWidth={1.5} />
            </button>
          </div>

          <nav className="flex-1 overflow-y-auto px-4 py-5 flex flex-col gap-1">
            {drawerItems.map((item, i) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMenuOpen(false)}
                  tabIndex={menuOpen ? 0 : -1}
                  className="sf-item flex items-center justify-between rounded-xl px-4 py-3.5"
                  style={{ '--i': i, color: active ? PRIMARY : INK, background: active ? BLUSH : 'transparent' }}
                >
                  <span className="flex items-center gap-3.5">
                    <span
                      className="flex items-center justify-center w-9 h-9 rounded-full"
                      style={{ background: WHITE, border: `1px solid ${HAIRLINE}40` }}
                    >
                      <Icon size={16} strokeWidth={1.6} />
                    </span>
                    <span className={`${display.className} text-[22px] font-medium`}>{item.label}</span>
                  </span>
                  <span className="flex items-center gap-2">
                    {item.badge > 0 && (
                      <span
                        className="text-[10px] font-semibold rounded-full min-w-[20px] h-[20px] flex items-center justify-center px-1.5"
                        style={{ background: LIGHT_GOLD, color: MAROON }}
                      >
                        {item.badge > 9 ? '9+' : item.badge}
                      </span>
                    )}
                    <ChevronRight size={16} strokeWidth={1.5} className="sf-chev" style={{ color: INK_FAINT }} />
                  </span>
                </Link>
              );
            })}
          </nav>

          <div
            className="sf-item px-6 py-5 text-[11px] tracking-[0.2em] uppercase text-center"
            style={{ '--i': drawerItems.length, color: INK_FAINT, borderTop: `1px solid ${HAIRLINE}40` }}
          >
            Crafted with love · {STORE_NAME}
          </div>
        </aside>
      </div>
    </>
  );
}