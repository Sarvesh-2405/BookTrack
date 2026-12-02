import { useEffect, useState } from 'react';
import { Pencil, PackagePlus } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { formatCurrency, getBookCoverUrl } from '../utils/formatters';
import LanguageSelector from './LanguageSelector';
import StockStatusBadge from './StockStatusBadge';
import AddToSaleButton from './AddToSaleButton';
import BookCoverPlaceholder from './BookCoverPlaceholder';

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

  useEffect(() => {
    const exists = book.variants?.some((v) => v.id === selectedVariantId);
    if (!exists || preferredLanguage) {
      setSelectedVariantId(pickDefaultVariant());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [book.id, book.variants, preferredLanguage]);

  const activeVariant =
    book.variants?.find((v) => v.id === selectedVariantId) || book.variants?.[0];

  if (!activeVariant) return null;

  const cartQty = getItemQuantity(activeVariant.id);
  const coverUrl = getBookCoverUrl(book.coverImage);

  return (
    <div className="group bg-white border border-surface-border rounded-2xl p-2.5 sm:p-3 shadow-card hover:shadow-card-hover transition flex flex-col justify-between">
      <div>
        <div className="relative aspect-[3/4] rounded-xl overflow-hidden bg-cream-50 mb-2.5 border border-cream-200/70">
          {coverUrl ? (
            <img
              src={coverUrl}
              alt={book.title}
              className="w-full h-full object-cover group-hover:scale-[1.03] transition duration-300"
              loading="lazy"
            />
          ) : (
            <BookCoverPlaceholder title={book.title} language={activeVariant.language} />
          )}

          {book.category?.name && (
            <span className="absolute top-2 left-2 px-2 py-0.5 rounded-lg bg-white/90 backdrop-blur-sm text-[10px] font-semibold text-forest-900 shadow-sm">
              {book.category.name}
            </span>
          )}

          <div className="absolute top-2 right-2 flex gap-1">
            {onQuickStock && (
              <button
                type="button"
                onClick={() => onQuickStock(book, activeVariant)}
                title="Quick stock update"
                className="p-1.5 rounded-lg bg-white/90 hover:bg-white text-forest-800 shadow-sm transition"
              >
                <PackagePlus className="w-3.5 h-3.5" />
              </button>
            )}
            {onEdit && (
              <button
                type="button"
                onClick={() => onEdit(book)}
                title="Edit book"
                className="p-1.5 rounded-lg bg-white/90 hover:bg-white text-charcoal shadow-sm transition"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        <h3
          className="font-semibold text-sm text-charcoal leading-snug line-clamp-2 min-h-[2.4rem]"
          title={book.title}
        >
          {book.title}
        </h3>
        {book.author ? (
          <p className="text-xs text-charcoal-light truncate mt-0.5">{book.author}</p>
        ) : (
          <p className="text-xs text-transparent select-none mt-0.5">-</p>
        )}

        <div className="mt-2">
          <LanguageSelector
            variants={book.variants}
            selectedVariantId={activeVariant.id}
            onSelect={setSelectedVariantId}
          />
        </div>

        <div className="mt-2 flex items-center justify-between gap-1">
          <StockStatusBadge
            stockQuantity={activeVariant.stockQuantity}
            lowStockThreshold={activeVariant.lowStockThreshold}
            compact
          />
          {activeVariant.edition && (
            <span className="text-[10px] text-charcoal-light truncate max-w-[55%]">
              {activeVariant.edition}
            </span>
          )}
        </div>
      </div>

      <div className="mt-3 pt-2.5 border-t border-surface-border flex items-center justify-between gap-2">
        <div>
          <span className="block text-base font-bold text-charcoal leading-none">
            {formatCurrency(activeVariant.sellingPrice, shop?.currency)}
          </span>
        </div>

        <AddToSaleButton
          stockQuantity={activeVariant.stockQuantity}
          cartQuantity={cartQty}
          compact={compact}
          onAdd={() => addItem(book, activeVariant, 1)}
          onUpdateQty={(next) => updateQuantity(activeVariant.id, next)}
        />
      </div>
    </div>
  );
}
