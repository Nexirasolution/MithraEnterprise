'use client';

import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import toast from 'react-hot-toast';

const WishlistContext = createContext(null);
const STORAGE_KEY = 'me_wishlist_v1';

// Rose pink / champagne gold / soft pink tokens (same as Navbar).
const ROSE = '#D96B91';       // rose pink: success icon
const GOLD = '#D4AF37';       // champagne gold: toast accent bar
const ROSE_GOLD = '#B76E79';  // rose gold: "removed" accent bar
const INK = '#4A211B';        // dark brown: toast text
const WHITE = '#FFFFFF';      // pure white: toast card

const toastStyle = {
  fontSize: '13px',
  fontWeight: 600,
  color: INK,
  background: WHITE,
  borderRadius: '4px',
  padding: '10px 14px',
  boxShadow: '0 2px 12px rgba(112,45,36,0.12)',
  borderLeft: `3px solid ${GOLD}`,
};

export function WishlistProvider({ children }) {
  const [wishlist, setWishlist] = useState([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setWishlist(JSON.parse(raw));
    } catch {}
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (loaded) localStorage.setItem(STORAGE_KEY, JSON.stringify(wishlist));
  }, [wishlist, loaded]);

  const addToWishlist = useCallback((productId) => {
    setWishlist((prev) => (prev.includes(productId) ? prev : [...prev, productId]));
    toast.success('Added to wishlist', {
      style: toastStyle,
      iconTheme: { primary: ROSE, secondary: WHITE },
    });
  }, []);

  const removeFromWishlist = useCallback((productId) => {
    setWishlist((prev) => prev.filter((id) => id !== productId));
    toast('Removed from wishlist', { icon: '💔', style: { ...toastStyle, borderLeftColor: ROSE_GOLD } });
  }, []);

  const toggleWishlist = useCallback((productId) => {
    setWishlist((prev) =>
      prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId]
    );
  }, []);

  const isWishlisted = useCallback((productId) => wishlist.includes(productId), [wishlist]);

  return (
    <WishlistContext.Provider
      value={{ wishlist, addToWishlist, removeFromWishlist, toggleWishlist, isWishlisted }}
    >
      {children}
    </WishlistContext.Provider>
  );
}

export function useWishlist() {
  const ctx = useContext(WishlistContext);
  if (!ctx) throw new Error('useWishlist must be used within WishlistProvider');
  return ctx;
}