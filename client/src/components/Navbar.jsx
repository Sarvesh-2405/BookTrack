import { Link } from 'react-router-dom';
import { Library, ShoppingBag, Settings, ArrowUpDown } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { formatCurrency } from '../utils/formatters';

export default function Navbar({ title, onOpenReorder }) {
  const { shop } = useAuth();
  const { totals } = useCart();

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-surface-border no-print">
      <div className="px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="lg:hidden w-8 h-8 rounded-xl bg-forest-800 text-saffron-300 flex items-center justify-center shrink-0">
            <Library className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h1 className="text-base sm:text-lg font-bold text-charcoal truncate">{title}</h1>
            <p className="lg:hidden text-[11px] text-charcoal-light truncate leading-tight">
              {shop?.shopName}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <Link
            to="/quick-sale"
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-forest-800 hover:bg-forest-900 text-white text-xs font-bold shadow-sm transition"
          >
            <ShoppingBag className="w-3.5 h-3.5 text-saffron-300" />
            <span className="hidden sm:inline">Sale</span>
            {totals.totalItems > 0 && (
              <span className="px-1.5 py-0.5 rounded-md bg-saffron-400 text-forest-950 font-extrabold text-[10px] sm:text-[11px]">
                {totals.totalItems} · {formatCurrency(totals.finalAmount, shop?.currency)}
              </span>
            )}
          </Link>

          <button
            type="button"
            onClick={onOpenReorder}
            className="lg:hidden p-2 rounded-xl border border-surface-border text-charcoal hover:bg-cream-50"
            title="Reorder Menu"
            aria-label="Reorder Menu"
          >
            <ArrowUpDown className="w-4 h-4" />
          </button>

          <Link
            to="/settings"
            className="lg:hidden p-2 rounded-xl border border-surface-border text-charcoal hover:bg-cream-50"
            aria-label="Settings"
          >
            <Settings className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </header>
  );
}
