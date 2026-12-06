import { useCallback, useEffect, useRef, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { ShoppingBag, BookOpen, Mic, Zap } from 'lucide-react';
import { LayoutGroup, motion } from 'framer-motion';
import { useAutoAnimate } from '@formkit/auto-animate/react';
import { Swiper, SwiperSlide } from 'swiper/react';
import { FreeMode, Navigation } from 'swiper/modules';
import 'swiper/css';
import 'swiper/css/navigation';
import { booksApi, categoriesApi } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { useLiveSync } from '../hooks/useLiveSync';
import { formatCurrency } from '../utils/formatters';
import SearchBar from '../components/SearchBar';
import BookCard from '../components/BookCard';
import SaleCart from '../components/SaleCart';
import ReceiptModal from '../components/ReceiptModal';
import ResponsiveDrawer from '../components/ResponsiveDrawer';
import AnimatedNumber from '../components/AnimatedNumber';
import AddToSaleButton from '../components/AddToSaleButton';
import EmptyState from '../components/EmptyState';
import { CardGridSkeleton } from '../components/LoadingSkeleton';

export default function QuickSalePage() {
  const { shop } = useAuth();
  const { totals, addItem, updateQuantity, getItemQuantity, syncCartWithBooks } = useCart();
  const { showToast } = useToast();
  const { openVoiceModal } = useOutletContext() || {};

  const [books, setBooks] = useState([]);
  const [quickTapBooks, setQuickTapBooks] = useState([]);
  const [categories, setCategories] = useState([]);
  const [initialLoading, setInitialLoading] = useState(true);
  const [fetching, setFetching] = useState(false);
  const hasLoadedRef = useRef(false);
  const requestIdRef = useRef(0);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [mobileCartOpen, setMobileCartOpen] = useState(false);
  const [completedSale, setCompletedSale] = useState(null);
  const [gridRef] = useAutoAnimate({ duration: 220 });

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 220);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    categoriesApi.list().then(setCategories).catch(() => {});
  }, []);

  const loadBooks = useCallback(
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
          stockStatus: 'available',
          sort: 'title_asc',
          limit: 100,
        });
        if (reqId !== requestIdRef.current) return;
        const items = data.items || [];
        setBooks(items);
        syncCartWithBooks(items);
        if (!debouncedSearch && !categoryId) {
          setQuickTapBooks(items.slice(0, 8));
        }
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
    [debouncedSearch, categoryId, showToast, syncCartWithBooks]
  );

  useEffect(() => {
    loadBooks();
  }, [loadBooks]);

  useLiveSync(loadBooks, { intervalMs: 15000 });

  const handleSaleCompleted = (sale) => {
    setMobileCartOpen(false);
    setCompletedSale(sale);
    loadBooks({ silent: true });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left: Fast Book Catalog Selection */}
      <div className="lg:col-span-7 xl:col-span-8 space-y-4">
        <div className="flex items-center gap-2.5">
          <SearchBar
            value={search}
            onChange={setSearch}
            placeholder="Search book title, author, or ISBN to bill..."
            className="flex-1"
            autoFocus
          />
          <button
            type="button"
            onClick={() => openVoiceModal && openVoiceModal()}
            className="inline-flex items-center justify-center gap-2 px-3.5 sm:px-4 py-2.5 rounded-xl bg-forest-800 hover:bg-forest-900 active:scale-95 text-white text-xs sm:text-sm font-bold shadow-sm border border-forest-700 shrink-0 transition"
            title="Add books by voice command"
          >
            <Mic className="w-4 h-4 text-saffron-300" />
            <span className="hidden sm:inline">Voice Sale</span>
          </button>
        </div>

        {/* Category Strip with Framer Motion Sliding Pill */}
        <LayoutGroup id="sale-categories">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            <button
              type="button"
              onClick={() => setCategoryId('')}
              className={`relative px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border transition-colors ${
                categoryId === ''
                  ? 'text-white border-forest-800'
                  : 'bg-white text-charcoal border-surface-border'
              }`}
            >
              {categoryId === '' && (
                <motion.span
                  layoutId="sale-category-pill"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-full bg-forest-800 shadow-sm"
                />
              )}
              <span className="relative z-10">All Books</span>
            </button>
            {categories.map((cat) => {
              const active = categoryId === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategoryId(cat.id)}
                  className={`relative px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border transition-colors ${
                    active
                      ? 'text-white border-forest-800'
                      : 'bg-white text-charcoal border-surface-border'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="sale-category-pill"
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

        {/* Swiper Touch Carousel for Quick-Tap Books */}
        {!initialLoading && !debouncedSearch && !categoryId && quickTapBooks.length > 1 && (
          <div className="bg-cream-50 border border-cream-200 rounded-2xl p-3">
            <div className="flex items-center gap-1.5 mb-2">
              <Zap className="w-3.5 h-3.5 text-saffron-500" />
              <span className="text-xs font-bold text-forest-900">Quick-Tap Shelf</span>
              <span className="text-[11px] text-charcoal-light">· Swipe for instant billing</span>
            </div>
            <Swiper
              modules={[FreeMode, Navigation]}
              freeMode
              grabCursor
              spaceBetween={10}
              slidesPerView={1.45}
              breakpoints={{
                480: { slidesPerView: 2.2, spaceBetween: 10 },
                768: { slidesPerView: 3.1, spaceBetween: 12 },
                1280: { slidesPerView: 3.5, spaceBetween: 12 },
              }}
            >
              {quickTapBooks.map((book) => {
                const variant =
                  book.variants?.find((v) => v.stockQuantity > 0) || book.variants?.[0];
                if (!variant) return null;
                return (
                  <SwiperSlide key={book.id}>
                    <div className="bg-white border border-surface-border rounded-xl p-2.5 shadow-sm flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-charcoal truncate">{book.title}</p>
                        <p className="text-[11px] text-charcoal-muted truncate">
                          {variant.language} ·{' '}
                          <span className="font-bold text-forest-800">
                            {formatCurrency(variant.sellingPrice, shop?.currency)}
                          </span>
                        </p>
                      </div>
                      <AddToSaleButton
                        stockQuantity={variant.stockQuantity}
                        cartQuantity={getItemQuantity(variant.id)}
                        compact
                        onAdd={() => addItem(book, variant, 1)}
                        onUpdateQty={(qty) => updateQuantity(variant.id, qty)}
                      />
                    </div>
                  </SwiperSlide>
                );
              })}
            </Swiper>
          </div>
        )}

        {initialLoading ? (
          <CardGridSkeleton count={6} />
        ) : books.length === 0 ? (
          <EmptyState
            icon={BookOpen}
            title="No available books found"
            description="Only books with available stock appear here for quick billing."
          />
        ) : (
          <div
            ref={gridRef}
            className={`grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-2.5 sm:gap-3 transition-opacity duration-150 ${
              fetching ? 'opacity-65' : 'opacity-100'
            }`}
          >
            {books.map((book) => (
              <BookCard key={book.id} book={book} compact />
            ))}
          </div>
        )}
      </div>

      {/* Right: Desktop Persistent Sale Cart */}
      <div className="hidden lg:block lg:col-span-5 xl:col-span-4 lg:sticky lg:top-20">
        <SaleCart onSaleCompleted={handleSaleCompleted} />
      </div>

      {/* Mobile Bottom Cart Trigger Bar */}
      {totals.totalItems > 0 && (
        <div className="lg:hidden fixed bottom-20 inset-x-4 z-30">
          <button
            type="button"
            onClick={() => setMobileCartOpen(true)}
            className="w-full flex items-center justify-between px-4 py-3 rounded-2xl bg-forest-900 text-white shadow-xl border border-forest-700 active:scale-[0.99] transition"
          >
            <div className="flex items-center gap-3 text-left">
              <div className="w-9 h-9 rounded-xl bg-saffron-400 text-forest-950 flex items-center justify-center">
                <ShoppingBag className="w-4 h-4" />
              </div>
              <div>
                <p className="text-[11px] font-bold text-saffron-300">
                  {totals.totalItems} {totals.totalItems === 1 ? 'book' : 'books'} selected
                </p>
                <AnimatedNumber
                  value={totals.finalAmount}
                  currency={shop?.currency || 'INR'}
                  className="text-sm font-extrabold block"
                />
              </div>
            </div>
            <span className="px-3.5 py-2 rounded-xl bg-saffron-400 text-forest-950 text-xs font-extrabold">
              View Cart &amp; Bill
            </span>
          </button>
        </div>
      )}

      {/* Mobile Swipeable Vaul Sale Cart Drawer */}
      <ResponsiveDrawer
        open={mobileCartOpen}
        onClose={() => setMobileCartOpen(false)}
        title="Current Sale Cart"
      >
        <SaleCart
          onSaleCompleted={handleSaleCompleted}
          onClose={() => setMobileCartOpen(false)}
        />
      </ResponsiveDrawer>

      <ReceiptModal
        open={Boolean(completedSale)}
        sale={completedSale}
        onClose={() => setCompletedSale(null)}
        onNewSale={() => {
          setCompletedSale(null);
          setSearch('');
        }}
      />
    </div>
  );
}
