import { useCallback, useEffect, useState } from 'react';
import { ShoppingBag, X, BookOpen, Mic } from 'lucide-react';
import { booksApi, categoriesApi } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { formatCurrency } from '../utils/formatters';
import SearchBar from '../components/SearchBar';
import BookCard from '../components/BookCard';
import SaleCart from '../components/SaleCart';
import ReceiptModal from '../components/ReceiptModal';
import VoiceSaleModal from '../components/VoiceSaleModal';
import EmptyState from '../components/EmptyState';
import { CardGridSkeleton } from '../components/LoadingSkeleton';

export default function QuickSalePage() {
  const { shop } = useAuth();
  const { totals } = useCart();
  const { showToast } = useToast();

  const [books, setBooks] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [mobileCartOpen, setMobileCartOpen] = useState(false);
  const [completedSale, setCompletedSale] = useState(null);
  const [voiceOpen, setVoiceOpen] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 220);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    categoriesApi.list().then(setCategories).catch(() => {});
  }, []);

  const loadBooks = useCallback(async () => {
    setLoading(true);
    try {
      const data = await booksApi.list({
        search: debouncedSearch,
        categoryId,
        stockStatus: 'available',
        sort: 'title_asc',
        limit: 40,
      });
      setBooks(data.items || []);
    } catch (err) {
      showToast(err.message || 'Failed to load books.', 'error');
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, categoryId, showToast]);

  useEffect(() => {
    loadBooks();
  }, [loadBooks]);

  const handleSaleCompleted = (sale) => {
    setMobileCartOpen(false);
    setCompletedSale(sale);
    loadBooks();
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
            onClick={() => setVoiceOpen(true)}
            className="inline-flex items-center justify-center gap-2 px-3.5 sm:px-4 py-2.5 rounded-xl bg-forest-800 hover:bg-forest-900 active:scale-95 text-white text-xs sm:text-sm font-bold shadow-sm border border-forest-700 shrink-0 transition"
            title="Add books by voice command"
          >
            <Mic className="w-4 h-4 text-saffron-300" />
            <span className="hidden sm:inline">Voice Sale</span>
          </button>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          <button
            type="button"
            onClick={() => setCategoryId('')}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border transition ${
              categoryId === ''
                ? 'bg-forest-800 text-white border-forest-800'
                : 'bg-white text-charcoal border-surface-border'
            }`}
          >
            All Books
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategoryId(cat.id)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border transition ${
                categoryId === cat.id
                  ? 'bg-forest-800 text-white border-forest-800'
                  : 'bg-white text-charcoal border-surface-border'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>

        {loading ? (
          <CardGridSkeleton count={6} />
        ) : books.length === 0 ? (
          <EmptyState
            icon={BookOpen}
            title="No available books found"
            description="Only books with available stock appear here for quick billing."
          />
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">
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
            className="w-full flex items-center justify-between px-4 py-3 rounded-2xl bg-forest-900 text-white shadow-xl border border-forest-700"
          >
            <div className="flex items-center gap-3 text-left">
              <div className="w-9 h-9 rounded-xl bg-saffron-400 text-forest-950 flex items-center justify-center">
                <ShoppingBag className="w-4 h-4" />
              </div>
              <div>
                <p className="text-[11px] font-bold text-saffron-300">
                  {totals.totalItems} {totals.totalItems === 1 ? 'book' : 'books'} selected
                </p>
                <p className="text-sm font-extrabold">
                  {formatCurrency(totals.finalAmount, shop?.currency)}
                </p>
              </div>
            </div>
            <span className="px-3.5 py-2 rounded-xl bg-saffron-400 text-forest-950 text-xs font-extrabold">
              View Cart & Bill
            </span>
          </button>
        </div>
      )}

      {/* Mobile Bottom Sheet Sale Cart */}
      {mobileCartOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex items-end bg-black/50">
          <div className="w-full max-h-[90vh] overflow-y-auto rounded-t-3xl bg-white animate-fade-up relative">
            <button
              type="button"
              onClick={() => setMobileCartOpen(false)}
              className="absolute top-3 right-3 z-10 p-2 rounded-full bg-gray-100 text-charcoal"
              aria-label="Close cart"
            >
              <X className="w-4 h-4" />
            </button>
            <SaleCart onSaleCompleted={handleSaleCompleted} />
          </div>
        </div>
      )}

      <ReceiptModal
        open={Boolean(completedSale)}
        sale={completedSale}
        onClose={() => setCompletedSale(null)}
        onNewSale={() => {
          setCompletedSale(null);
          setSearch('');
        }}
      />

      <VoiceSaleModal open={voiceOpen} onClose={() => setVoiceOpen(false)} />
    </div>
  );
}
