import { useEffect, useRef, useState } from 'react';
import { Pencil, PackagePlus, MoreVertical } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { formatCurrency, getBookCoverUrl } from '../utils/formatters';
import LanguageSelector from './LanguageSelector';
import StockStatusBadge from './StockStatusBadge';
import AddToSaleButton from './AddToSaleButton';
import BookCoverPlaceholder from './BookCoverPlaceholder';
import AnimatedNumber from './AnimatedNumber';

export default function BookCard({
  book,
  preferredLanguage = '',
  onEdit,
  onQuickStock,
  compact = false,
}) {
  const { shop } = useAuth();
  const { addItem, updateQuantity, getItemQuantity } = useCart();

  const pickDefaultVariant = () => {
    if (!book.variants || book.variants.length === 0) return null;
    if (preferredLanguage) {
      const langMatch = book.variants.find(
        (v) => v.language.toLowerCase() === preferredLanguage.toLowerCase()
      );
      if (langMatch) return langMatch.id;
    }
    const inStock = book.variants.find((v) => v.stockQuantity > 0);
    return (inStock || book.variants[0]).id;
  };

  const [selectedVariantId, setSelectedVariantId] = useState(pickDefaultVariant);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    const exists = book.variants?.some((v) => v.id === selectedVariantId);
    if (!exists || preferredLanguage) {
      setSelectedVariantId(pickDefaultVariant());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [book.id, book.variants, preferredLanguage]);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
    };
  }, [menuOpen]);

  const activeVariant =
    book.variants?.find((v) => v.id === selectedVariantId) || book.variants?.[0];

  if (!activeVariant) return null;

  const cartQty = getItemQuantity(activeVariant.id);
  const coverUrl = getBookCoverUrl(book.coverImage);
  const hasActions = Boolean(onQuickStock || onEdit);

  return (
    <div className="group bg-white border border-surface-border rounded-2xl p-2 sm:p-2.5 shadow-card hover:shadow-card-hover transition flex flex-col justify-between">
      <div>
        <div className="relative aspect-[3/4] rounded-xl overflow-hidden bg-cream-50 mb-2 border border-cream-200/70">
          {coverUrl ? (
            <img
              src={coverUrl}
              alt={book.title}
              className="w-full h-full object-contain bg-cream-50 group-hover:scale-[1.03] transition duration-300"
              loading="lazy"
            />
          ) : (
            <BookCoverPlaceholder title={book.title} />
          )}

          {book.category?.name && (
            <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-md bg-white/95 backdrop-blur-sm text-[10px] font-semibold text-forest-900 shadow-sm max-w-[65%] truncate">
              {book.category.name}
            </span>
          )}

          {hasActions && (
            <div ref={menuRef} className="absolute top-1.5 right-1.5">
              <button
                type="button"
                onClick={() => setMenuOpen((o) => !o)}
                title="Book actions"
                aria-label="Book actions"
                className="p-1.5 rounded-lg bg-white/95 hover:bg-white text-charcoal shadow-sm transition"
              >
                <MoreVertical className="w-3.5 h-3.5" />
              </button>

              {menuOpen && (
                <div className="absolute right-0 mt-1 w-36 bg-white rounded-xl shadow-xl border border-surface-border py-1 z-20 animate-fade-up">
                  {onQuickStock && (
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onQuickStock(book, activeVariant);
                      }}
                      className="w-full px-3 py-2 text-left text-xs font-semibold text-forest-800 hover:bg-cream-50 flex items-center gap-2"
                    >
                      <PackagePlus className="w-3.5 h-3.5" />
                      Update Stock
                    </button>
                  )}
                  {onEdit && (
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onEdit(book);
                      }}
                      className="w-full px-3 py-2 text-left text-xs font-semibold text-charcoal hover:bg-cream-50 flex items-center gap-2"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      Edit Book
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        <h3
          className="font-bold text-xs sm:text-sm text-charcoal leading-snug line-clamp-2"
          title={book.title}
        >
          {book.title}
        </h3>
        {book.author && (
          <p className="text-[11px] text-charcoal-light truncate mt-0.5">{book.author}</p>
        )}

        <div className="mt-2 flex items-center justify-between gap-1.5">
          <div className="min-w-0 flex-1">
            <LanguageSelector
              variants={book.variants}
              selectedVariantId={activeVariant.id}
              onSelect={setSelectedVariantId}
              groupId={book.id}
            />
          </div>
          <div className="shrink-0">
            <StockStatusBadge
              stockQuantity={activeVariant.stockQuantity}
              lowStockThreshold={activeVariant.lowStockThreshold}
              compact
            />
          </div>
        </div>
      </div>

      <div className="mt-2 pt-2 border-t border-surface-border flex items-center justify-between gap-1.5">
        <AnimatedNumber
          value={activeVariant.sellingPrice}
          currency={shop?.currency || 'INR'}
          className="text-sm sm:text-base font-extrabold text-charcoal leading-none"
        />

        <AddToSaleButton
          stockQuantity={activeVariant.stockQuantity}
          cartQuantity={cartQty}
          compact={compact || true}
          onAdd={() => addItem(book, activeVariant, 1)}
          onUpdateQty={(next) => updateQuantity(activeVariant.id, next)}
        />
      </div>
    </div>
  );
}
