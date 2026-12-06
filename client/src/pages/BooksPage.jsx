import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useOutletContext, useSearchParams } from 'react-router-dom';
import { LayoutGroup, motion } from 'framer-motion';
import { useAutoAnimate } from '@formkit/auto-animate/react';
import {
  Plus,
  LayoutGrid,
  List,
  ShoppingBag,
  ChevronRight,
  PackagePlus,
  Pencil,
  BookOpen,
  Mic,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { booksApi, categoriesApi } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { useLiveSync } from '../hooks/useLiveSync';
import { formatCurrency, getBookCoverUrl, LANGUAGE_OPTIONS } from '../utils/formatters';
import SearchBar from '../components/SearchBar';
import BookCard from '../components/BookCard';
import BookFormModal from '../components/BookFormModal';
import QuickStockModal from '../components/QuickStockModal';
import ResponsiveDrawer from '../components/ResponsiveDrawer';
import AnimatedNumber from '../components/AnimatedNumber';
import EmptyState from '../components/EmptyState';
import { CardGridSkeleton } from '../components/LoadingSkeleton';
import StockStatusBadge from '../components/StockStatusBadge';
import AddToSaleButton from '../components/AddToSaleButton';
import BookCoverPlaceholder from '../components/BookCoverPlaceholder';

export default function BooksPage() {
  const { shop } = useAuth();
  const { totals, addItem, updateQuantity, getItemQuantity, syncCartWithBooks } = useCart();
  const { showToast } = useToast();
  const { openVoiceModal } = useOutletContext() || {};
  const [searchParams, setSearchParams] = useSearchParams();

  const [books, setBooks] = useState([]);
  const [categories, setCategories] = useState([]);
  const [availableLanguages, setAvailableLanguages] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [initialLoading, setInitialLoading] = useState(true);
  const [fetching, setFetching] = useState(false);
  const hasLoadedRef = useRef(false);
  const requestIdRef = useRef(0);

  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [language, setLanguage] = useState('');
  const [stockStatus, setStockStatus] = useState('all');
  const [sort, setSort] = useState('newest');
  const [viewMode, setViewMode] = useState('grid');
  const [page, setPage] = useState(1);

  const [bookModalOpen, setBookModalOpen] = useState(false);
  const [editingBook, setEditingBook] = useState(null);
  const [stockTarget, setStockTarget] = useState(null);
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const [gridRef] = useAutoAnimate({ duration: 220 });

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 260);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    if (searchParams.get('action') === 'add') {
      setEditingBook(null);
      setBookModalOpen(true);
      searchParams.delete('action');
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  useEffect(() => {
    categoriesApi.list().then(setCategories).catch(() => {});
  }, []);

  const fetchBooks = useCallback(
    async ({ silent = false } = {}) => {
      const reqId = ++requestIdRef.current;
      if (!silent) {
        if (!hasLoadedRef.current) {
          setInitialLoading(true);
        } else {
          setFetching(true);
        }
      }
      try {
        const data = await booksApi.list({
          search: debouncedSearch,
          categoryId,
          language,
          stockStatus,
          sort,
          page,
          limit: 20,
        });
        if (reqId !== requestIdRef.current) return;
        const items = data.items || [];
        setBooks(items);
        syncCartWithBooks(items);
        setAvailableLanguages(data.availableLanguages || []);
        setPagination(data.pagination || { page: 1, totalPages: 1, total: 0 });
        hasLoadedRef.current = true;
      } catch (err) {
        if (!silent) {
          showToast(err.message || 'Failed to load books.', 'error');
        }
      } finally {
        if (reqId === requestIdRef.current && !silent) {
          setInitialLoading(false);
          setFetching(false);
        }
      }
    },
    [debouncedSearch, categoryId, language, stockStatus, sort, page, showToast, syncCartWithBooks]
  );

  useEffect(() => {
    fetchBooks();
  }, [fetchBooks]);

  useLiveSync(fetchBooks, {
    intervalMs: 15000,
    paused: bookModalOpen || Boolean(stockTarget),
  });

  const languageFilterOptions = Array.from(
    new Set([...availableLanguages, ...LANGUAGE_OPTIONS])
  );

  const activeFilterCount =
    (language ? 1 : 0) + (stockStatus !== 'all' ? 1 : 0) + (sort !== 'newest' ? 1 : 0);

  return (
    <div className="space-y-3 sm:space-y-4">
      {/* Sticky Search & Primary Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3">
        <div className="flex items-center gap-2 flex-1">
          <SearchBar
            value={search}
            onChange={setSearch}
            placeholder="Search book title, author, or ISBN..."
            className="flex-1"
          />
          {openVoiceModal && (
            <button
              type="button"
              onClick={openVoiceModal}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-saffron-100 hover:bg-saffron-200 text-forest-950 border border-saffron-300 text-xs font-bold shadow-sm shrink-0 transition active:scale-95"
              title="Add book using voice command"
            >
              <Mic className="w-4 h-4 text-forest-900" />
              <span className="hidden md:inline">Voice</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 justify-between sm:justify-end">
          <div className="flex items-center gap-1.5">
            <div className="inline-flex bg-white border border-surface-border rounded-xl p-1">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`p-1.5 sm:p-2 rounded-lg transition ${
                  viewMode === 'grid'
                    ? 'bg-forest-800 text-white'
                    : 'text-charcoal-muted hover:text-charcoal'
                }`}
                title="Grid view"
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`p-1.5 sm:p-2 rounded-lg transition ${
                  viewMode === 'list'
                    ? 'bg-forest-800 text-white'
                    : 'text-charcoal-muted hover:text-charcoal'
                }`}
                title="List view"
              >
                <List className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setMobileFilterOpen(true)}
              className={`sm:hidden inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold transition ${
                activeFilterCount > 0
                  ? 'bg-forest-50 border-forest-600 text-forest-800'
                  : 'bg-white border-surface-border text-charcoal'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Filters</span>
              {activeFilterCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-forest-800 text-white text-[10px] font-bold leading-none">
                  {activeFilterCount}
                </span>
              )}
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setEditingBook(null);
              setBookModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 sm:py-2.5 rounded-xl bg-forest-800 hover:bg-forest-900 text-white text-xs sm:text-sm font-bold shadow-sm transition"
          >
            <Plus className="w-4 h-4" />
            <span>Add Book</span>
          </button>
        </div>
      </div>

      {/* Category Chips (Blinkit/Zepto style horizontal strip with sliding pill) */}
      <LayoutGroup id="books-categories">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar -mx-3 px-3 sm:mx-0 sm:px-0 pb-0.5">
          <button
            type="button"
            onClick={() => {
              setCategoryId('');
              setPage(1);
            }}
            className={`relative px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border transition-colors ${
              categoryId === ''
                ? 'text-white border-forest-800'
                : 'bg-white text-charcoal border-surface-border hover:bg-cream-50'
            }`}
          >
            {categoryId === '' && (
              <motion.span
                layoutId="books-category-pill"
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="absolute inset-0 rounded-full bg-forest-800 shadow-sm"
              />
            )}
            <span className="relative z-10">All</span>
          </button>
          {categories.map((cat) => {
            const active = categoryId === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setCategoryId(cat.id);
                  setPage(1);
                }}
                className={`relative px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border transition-colors ${
                  active
                    ? 'text-white border-forest-800'
                    : 'bg-white text-charcoal border-surface-border hover:bg-cream-50'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="books-category-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-full bg-forest-800 shadow-sm"
                  />
                )}
                <span className="relative z-10">{cat.name}</span>
              </button>
            );
          })}
        </div>
      </LayoutGroup>

      {/* Desktop Filters & Sort Row */}
      <div className="hidden sm:flex flex-wrap items-center gap-2 bg-white border border-surface-border rounded-2xl p-3">
        <select
          value={language}
          onChange={(e) => {
            setLanguage(e.target.value);
            setPage(1);
          }}
          className="px-3 py-1.5 rounded-xl border border-surface-border bg-cream-50 text-xs font-semibold text-charcoal focus:outline-none"
        >
          <option value="">All Languages</option>
          {languageFilterOptions.map((lang) => (
            <option key={lang} value={lang}>
              {lang}
            </option>
          ))}
        </select>

        <select
          value={stockStatus}
          onChange={(e) => {
            setStockStatus(e.target.value);
            setPage(1);
          }}
          className="px-3 py-1.5 rounded-xl border border-surface-border bg-cream-50 text-xs font-semibold text-charcoal focus:outline-none"
        >
          <option value="all">All Stock</option>
          <option value="available">Available</option>
          <option value="low_stock">Low Stock</option>
          <option value="out_of_stock">Out of Stock</option>
        </select>

        <div className="ml-auto flex items-center gap-2">
          <span className="text-xs font-medium text-charcoal-light">
            {pagination.total} {pagination.total === 1 ? 'book' : 'books'}
          </span>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-surface-border bg-cream-50 text-xs font-semibold text-charcoal focus:outline-none"
          >
            <option value="newest">Sort: Newest</option>
            <option value="title_asc">Name: A → Z</option>
            <option value="title_desc">Name: Z → A</option>
            <option value="price_asc">Price: Low → High</option>
            <option value="price_desc">Price: High → Low</option>
            <option value="stock_asc">Stock: Low → High</option>
            <option value="stock_desc">Stock: High → Low</option>
          </select>
        </div>
      </div>

      {/* Content */}
      {initialLoading ? (
        <CardGridSkeleton count={8} />
      ) : books.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="No books match your filters"
          description="Add your first book with language variants, or clear your search and category filters."
          action={
            <button
              type="button"
              onClick={() => {
                setEditingBook(null);
                setBookModalOpen(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-forest-800 text-white text-sm font-bold hover:bg-forest-900"
            >
              <Plus className="w-4 h-4" />
              Add Book to Stall
            </button>
          }
        />
      ) : viewMode === 'grid' ? (
        <div
          ref={gridRef}
          className={`grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2.5 sm:gap-3.5 transition-opacity duration-150 ${
            fetching ? 'opacity-65' : 'opacity-100'
          }`}
        >
          {books.map((book) => (
            <BookCard
              key={book.id}
              book={book}
              preferredLanguage={language}
              onEdit={(b) => {
                setEditingBook(b);
                setBookModalOpen(true);
              }}
              onQuickStock={(b, v) => setStockTarget({ book: b, variant: v })}
            />
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          {books.map((book) => {
            const coverUrl = getBookCoverUrl(book.coverImage);
            return (
              <div
                key={book.id}
                className="bg-white border border-surface-border rounded-2xl p-3.5 shadow-card flex flex-col sm:flex-row gap-3.5"
              >
                <div className="flex items-start gap-3 sm:w-64 shrink-0">
                  <div className="w-16 h-22 aspect-[3/4] rounded-xl overflow-hidden bg-cream-50 border border-cream-200 shrink-0">
                    {coverUrl ? (
                      <img src={coverUrl} alt={book.title} className="w-full h-full object-cover" />
                    ) : (
                      <BookCoverPlaceholder title={book.title} />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-bold text-sm text-charcoal leading-snug">{book.title}</h3>
                    {book.author && (
                      <p className="text-xs text-charcoal-muted truncate mt-0.5">{book.author}</p>
                    )}
                    {book.category?.name && (
                      <span className="inline-block mt-1.5 px-2 py-0.5 rounded-md bg-forest-50 text-forest-800 text-[10px] font-semibold">
                        {book.category.name}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setEditingBook(book);
                        setBookModalOpen(true);
                      }}
                      className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-forest-700 hover:underline"
                    >
                      <Pencil className="w-3 h-3" />
                      Edit Book
                    </button>
                  </div>
                </div>

                <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-2">
                  {book.variants.map((variant) => (
                    <div
                      key={variant.id}
                      className="p-2.5 rounded-xl bg-cream-50/80 border border-cream-200 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-charcoal">{variant.language}</span>
                          <StockStatusBadge
                            stockQuantity={variant.stockQuantity}
                            lowStockThreshold={variant.lowStockThreshold}
                            compact
                          />
                        </div>
                        <p className="text-xs font-bold text-forest-800 mt-1">
                          {formatCurrency(variant.sellingPrice, shop?.currency)}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setStockTarget({ book, variant })}
                          className="p-1.5 rounded-lg bg-white border border-surface-border text-charcoal hover:bg-gray-50"
                          title="Quick stock update"
                        >
                          <PackagePlus className="w-3.5 h-3.5" />
                        </button>
                        <AddToSaleButton
                          stockQuantity={variant.stockQuantity}
                          cartQuantity={getItemQuantity(variant.id)}
                          compact
                          onAdd={() => addItem(book, variant, 1)}
                          onUpdateQty={(qty) => updateQuantity(variant.id, qty)}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {pagination.totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 pt-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="px-3.5 py-2 rounded-xl bg-white border border-surface-border text-xs font-semibold disabled:opacity-40"
          >
            Previous
          </button>
          <span className="text-xs font-semibold text-charcoal-muted px-2">
            Page {pagination.page} of {pagination.totalPages}
          </span>
          <button
            type="button"
            disabled={page >= pagination.totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="px-3.5 py-2 rounded-xl bg-white border border-surface-border text-xs font-semibold disabled:opacity-40"
          >
            Next
          </button>
        </div>
      )}

      {/* Blinkit-style floating cart bar when items are in cart */}
      {totals.totalItems > 0 && (
        <div className="fixed bottom-20 lg:bottom-6 inset-x-4 lg:left-72 lg:right-8 z-30 pointer-events-none">
          <Link
            to="/quick-sale"
            className="pointer-events-auto max-w-xl mx-auto flex items-center justify-between px-4 py-3 rounded-2xl bg-forest-900 text-white shadow-xl border border-forest-700 hover:bg-forest-950 transition"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-saffron-400 text-forest-950 flex items-center justify-center font-bold">
                <ShoppingBag className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-bold text-saffron-300">
                  {totals.totalItems} {totals.totalItems === 1 ? 'book' : 'books'} in cart
                </p>
                <AnimatedNumber
                  value={totals.finalAmount}
                  currency={shop?.currency || 'INR'}
                  className="text-sm font-extrabold block"
                />
              </div>
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-bold bg-white/15 px-3 py-1.5 rounded-xl">
              Complete Sale
              <ChevronRight className="w-4 h-4" />
            </span>
          </Link>
        </div>
      )}

      <BookFormModal
        open={bookModalOpen}
        book={editingBook}
        onClose={() => setBookModalOpen(false)}
        onSaved={fetchBooks}
      />

      <QuickStockModal
        open={Boolean(stockTarget)}
        book={stockTarget?.book}
        variant={stockTarget?.variant}
        onClose={() => setStockTarget(null)}
        onUpdated={fetchBooks}
      />

      {/* Mobile Filter & Sort Swipeable Vaul Drawer */}
      <ResponsiveDrawer
        open={mobileFilterOpen}
        onClose={() => setMobileFilterOpen(false)}
        title="Filter & Sort Books"
      >
        <div className="p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-surface-border pb-3">
            <div>
              <h3 className="text-base font-bold text-charcoal">Filter &amp; Sort Books</h3>
              <p className="text-xs text-charcoal-muted">
                {pagination.total} {pagination.total === 1 ? 'book' : 'books'} found
              </p>
            </div>
            <button
              type="button"
              onClick={() => setMobileFilterOpen(false)}
              className="p-1.5 rounded-lg text-charcoal-light hover:bg-gray-100"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-charcoal mb-1">Language</label>
              <select
                value={language}
                onChange={(e) => {
                  setLanguage(e.target.value);
                  setPage(1);
                }}
                className="w-full px-3.5 py-2.5 rounded-xl border border-surface-border bg-cream-50 text-sm font-semibold text-charcoal"
              >
                <option value="">All Languages</option>
                {languageFilterOptions.map((lang) => (
                  <option key={lang} value={lang}>
                    {lang}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-charcoal mb-1">
                Stock Status
              </label>
              <select
                value={stockStatus}
                onChange={(e) => {
                  setStockStatus(e.target.value);
                  setPage(1);
                }}
                className="w-full px-3.5 py-2.5 rounded-xl border border-surface-border bg-cream-50 text-sm font-semibold text-charcoal"
              >
                <option value="all">All Stock</option>
                <option value="available">Available Only</option>
                <option value="low_stock">Low Stock</option>
                <option value="out_of_stock">Out of Stock</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-charcoal mb-1">Sort By</label>
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-surface-border bg-cream-50 text-sm font-semibold text-charcoal"
              >
                <option value="newest">Newest First</option>
                <option value="title_asc">Name: A → Z</option>
                <option value="title_desc">Name: Z → A</option>
                <option value="price_asc">Price: Low → High</option>
                <option value="price_desc">Price: High → Low</option>
                <option value="stock_asc">Stock: Low → High</option>
                <option value="stock_desc">Stock: High → Low</option>
              </select>
            </div>
          </div>

          <div className="flex items-center gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                setLanguage('');
                setStockStatus('all');
                setSort('newest');
                setPage(1);
              }}
              className="px-4 py-2.5 rounded-xl border border-surface-border text-xs font-semibold text-charcoal"
            >
              Reset
            </button>
            <button
              type="button"
              onClick={() => setMobileFilterOpen(false)}
              className="flex-1 py-2.5 rounded-xl bg-forest-800 text-white text-sm font-bold"
            >
              Show Books
            </button>
          </div>
        </div>
      </ResponsiveDrawer>
    </div>
  );
}
