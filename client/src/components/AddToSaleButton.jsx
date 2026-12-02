import { Plus } from 'lucide-react';
import QuantitySelector from './QuantitySelector';

export default function AddToSaleButton({
  stockQuantity,
  cartQuantity,
  onAdd,
  onUpdateQty,
  compact = false,
}) {
  if (stockQuantity <= 0) {
    return (
      <button
        type="button"
        disabled
        className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-gray-100 text-gray-400 border border-gray-200 cursor-not-allowed"
      >
        Out
      </button>
    );
  }

  if (cartQuantity > 0) {
    return (
      <QuantitySelector
        quantity={cartQuantity}
        maxStock={stockQuantity}
        onChange={onUpdateQty}
        size={compact ? 'sm' : 'md'}
      />
    );
  }

  return (
    <button
      type="button"
      onClick={onAdd}
      className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold bg-forest-50 text-forest-800 border border-forest-600/40 hover:bg-forest-800 hover:text-white active:scale-95 transition"
    >
      <Plus className="w-3.5 h-3.5" />
      <span>{compact ? 'Add' : 'Add to Sale'}</span>
    </button>
  );
}
