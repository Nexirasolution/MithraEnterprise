'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { Plus, Pencil, Trash2, Search, X, UploadCloud, ChevronLeft, ChevronRight } from 'lucide-react';
import { formatINR } from '@/lib/utils';

const PAGE_SIZES = [10, 20, 50, 100];

// Fetch every page, so search and filters see the whole catalogue.
// Stops as soon as a request returns nothing new.
async function fetchAllProducts() {
  const byId = new Map();
  for (let page = 1; page <= 200; page++) {
    const res = await fetch(`/api/products?limit=100&page=${page}`);
    if (!res.ok) throw new Error('Failed to load products');
    const data = await res.json();
    const before = byId.size;
    (data.products || []).forEach((p) => byId.set(p._id, p));
    if (byId.size === before) break;
  }
  return [...byId.values()];
}

export default function AdminProductsPage() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [sortBy, setSortBy] = useState('newest'); // newest | category | name | priceLow | priceHigh
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  async function load() {
    setLoading(true);
    try {
      setProducts(await fetchAllProducts());
    } catch {
      toast.error('Failed to load products');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    fetch('/api/categories')
      .then((r) => r.json())
      .then((d) => setCategories(d.categories || []))
      .catch(() => toast.error('Failed to load categories'));
  }, []);

  async function remove(id) {
    if (!confirm('Delete this product?')) return;
    const res = await fetch(`/api/products/${id}`, { method: 'DELETE' });
    if (res.ok) {
      toast.success('Product deleted');
      // Remove locally so you stay on the same page
      setProducts((list) => list.filter((p) => p._id !== id));
    } else toast.error('Failed to delete');
  }

  // Works whether p.category is a populated object or just an id
  const categoryNames = useMemo(
    () => new Map(categories.map((c) => [String(c._id), c.name])),
    [categories]
  );
  const getCategoryId = (p) => String(p.category?._id || p.category || '');
  const getCategoryName = (p) => p.category?.name || categoryNames.get(getCategoryId(p)) || '';

  const filtered = useMemo(() => {
    // Every typed word must appear in the name, category or SKU
    const words = search.toLowerCase().split(/\s+/).filter(Boolean);

    const list = products.filter((p) => {
      if (categoryFilter !== 'all' && getCategoryId(p) !== categoryFilter) return false;
      const text = `${p.name || ''} ${getCategoryName(p)} ${p.sku || ''}`.toLowerCase();
      return words.every((w) => text.includes(w));
    });

    list.sort((a, b) => {
      switch (sortBy) {
        case 'category':
          return getCategoryName(a).localeCompare(getCategoryName(b));
        case 'name':
          return (a.name || '').localeCompare(b.name || '');
        case 'priceLow':
          return (a.basePrice || 0) - (b.basePrice || 0);
        case 'priceHigh':
          return (b.basePrice || 0) - (a.basePrice || 0);
        default:
          return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
      }
    });

    return list;
  }, [products, categoryNames, search, categoryFilter, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages); // e.g. after deleting the last row of a page
  const start = (currentPage - 1) * pageSize;
  const visible = filtered.slice(start, start + pageSize);

  // Page numbers to show: first, last, and neighbours of the current page
  const pageNumbers = Array.from({ length: totalPages }, (_, i) => i + 1).filter(
    (n) => n === 1 || n === totalPages || Math.abs(n - currentPage) <= 1
  );

  // Any change to search, filter, sort or page size goes back to page 1
  const update = (setter) => (value) => {
    setter(value);
    setPage(1);
  };
  const changeSearch = update(setSearch);
  const changeCategory = update(setCategoryFilter);
  const changeSort = update(setSortBy);
  const changePageSize = update(setPageSize);

  const pageButton = 'min-w-8 h-8 px-2 rounded-lg border border-brand-ink/10 flex items-center justify-center disabled:opacity-40';

  return (
    <div>
      <div className="flex gap-2 mb-4">
        <Link href="/admin/products/bulk" className="btn-secondary flex items-center gap-1 text-sm">
          <UploadCloud size={16} /> Bulk Add
        </Link>
        <Link href="/admin/products/new" className="btn-primary flex items-center gap-1 text-sm">
          <Plus size={16} /> Add Product
        </Link>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 mb-4">
        <div className="relative flex-1 min-w-[220px]">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-brand-ink/40" />
          <input
            value={search}
            onChange={(e) => changeSearch(e.target.value)}
            placeholder="Search by product, category or SKU..."
            aria-label="Search products"
            className="w-full pl-9 pr-8 py-2 text-sm rounded-lg border border-brand-ink/10 outline-none focus:border-brand-magenta"
          />
          {search && (
            <button
              type="button"
              onClick={() => changeSearch('')}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-brand-ink/40"
            >
              <X size={14} />
            </button>
          )}
        </div>

        <select
          value={categoryFilter}
          onChange={(e) => changeCategory(e.target.value)}
          aria-label="Filter by category"
          className="px-3 py-2 text-sm rounded-lg border border-brand-ink/10 outline-none focus:border-brand-magenta"
        >
          <option value="all">All Categories</option>
          {categories.map((c) => (
            <option key={c._id} value={c._id}>{c.name}</option>
          ))}
        </select>

        <select
          value={sortBy}
          onChange={(e) => changeSort(e.target.value)}
          aria-label="Sort products"
          className="px-3 py-2 text-sm rounded-lg border border-brand-ink/10 outline-none focus:border-brand-magenta"
        >
          <option value="newest">Sort: Newest</option>
          <option value="category">Sort: Category (A–Z)</option>
          <option value="name">Sort: Name (A–Z)</option>
          <option value="priceLow">Sort: Price (Low to High)</option>
          <option value="priceHigh">Sort: Price (High to Low)</option>
        </select>
      </div>

      {loading ? (
        <p className="text-brand-ink/50">Loading...</p>
      ) : (
        <>
          <div className="card-soft overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left border-b border-brand-ink/10 text-brand-ink/50">
                  <th className="p-3">Product</th>
                  <th className="p-3">SKU</th>
                  <th className="p-3">Category</th>
                  <th className="p-3">Price</th>
                  <th className="p-3">Variants</th>
                  <th className="p-3">Status</th>
                  <th className="p-3"></th>
                </tr>
              </thead>
              <tbody>
                {visible.map((p) => (
                  <tr key={p._id} className="border-b border-brand-ink/5">
                    <td className="p-3 font-medium">{p.name}</td>
                    <td className="p-3 text-brand-ink/60">
                      {p.sku || <span className="text-brand-ink/30">—</span>}
                    </td>
                    <td className="p-3 text-brand-ink/60">{getCategoryName(p)}</td>
                    <td className="p-3">{formatINR(p.basePrice)}</td>
                    <td className="p-3">{p.variants?.length || 0}</td>
                    <td className="p-3">
                      <span className={`px-2 py-1 rounded-full text-xs ${p.isActive ? 'bg-brand-green/15 text-brand-deepgreen' : 'bg-brand-ink/10 text-brand-ink/50'}`}>
                        {p.isActive ? 'Active' : 'Hidden'}
                      </span>
                    </td>
                    <td className="p-3 flex gap-2 justify-end">
                      <Link href={`/admin/products/${p._id}/edit`} aria-label="Edit product" className="p-1.5 text-brand-magenta"><Pencil size={16} /></Link>
                      <button type="button" onClick={() => remove(p._id)} aria-label="Delete product" className="p-1.5 text-brand-magenta"><Trash2 size={16} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {filtered.length === 0 && (
              <p className="text-center text-brand-ink/40 py-10">
                {products.length === 0
                  ? 'No products yet. Add your first product!'
                  : 'No products match your filters.'}
              </p>
            )}
          </div>

          {/* Pagination */}
          {filtered.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 mt-4 text-sm">
              <p className="text-brand-ink/50">
                Showing {start + 1}–{start + visible.length} of {filtered.length}
              </p>

              <div className="flex items-center gap-1">
                <button type="button" onClick={() => setPage(currentPage - 1)} disabled={currentPage === 1} aria-label="Previous page" className={pageButton}>
                  <ChevronLeft size={16} />
                </button>
                {pageNumbers.map((n, i) => (
                  <span key={n} className="flex items-center gap-1">
                    {i > 0 && n - pageNumbers[i - 1] > 1 && <span className="px-1 text-brand-ink/40">…</span>}
                    <button
                      type="button"
                      onClick={() => setPage(n)}
                      aria-current={n === currentPage ? 'page' : undefined}
                      className={`${pageButton} ${n === currentPage ? 'bg-brand-magenta text-white' : ''}`}
                    >
                      {n}
                    </button>
                  </span>
                ))}
                <button type="button" onClick={() => setPage(currentPage + 1)} disabled={currentPage === totalPages} aria-label="Next page" className={pageButton}>
                  <ChevronRight size={16} />
                </button>
              </div>

              <select
                value={pageSize}
                onChange={(e) => changePageSize(Number(e.target.value))}
                aria-label="Products per page"
                className="px-2 py-1.5 rounded-lg border border-brand-ink/10 outline-none"
              >
                {PAGE_SIZES.map((n) => (
                  <option key={n} value={n}>{n} per page</option>
                ))}
              </select>
            </div>
          )}
        </>
      )}
    </div>
  );
}