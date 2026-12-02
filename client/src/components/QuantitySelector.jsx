import { Minus, Plus } from 'lucide-react';

export default function QuantitySelector({
  quantity,
  maxStock,
  onChange,
  size = 'md',
}) {
  const isSmall = size === 'sm';

  return (
    <div
      className={`inline-flex items-center bg-forest-800 text-white rounded-xl overflow-hidden shadow-sm ${
        isSmall ? 'h-8' : 'h-9'
      }`}
    >
      <button
        type="button"
        onClick={() => onChange(quantity - 1)}
        className={`${
          isSmall ? 'px-2' : 'px-2.5'
        } h-full flex items-center justify-center hover:bg-forest-900 active:bg-forest-950 transition`}
        aria-label="Decrease quantity"
      >
        <Minus className="w-3.5 h-3.5" />
      </button>
      <span
        className={`${
          isSmall ? 'min-w-[1.5rem] text-xs' : 'min-w-[1.75rem] text-sm'
        } text-center font-bold px-1`}
      >
        {quantity}
      </span>
      <button
        type="button"
        onClick={() => onChange(quantity + 1)}
        disabled={maxStock !== undefined && quantity >= maxStock}
        className={`${
          isSmall ? 'px-2' : 'px-2.5'
        } h-full flex items-center justify-center hover:bg-forest-900 active:bg-forest-950 disabled:opacity-40 transition`}
        aria-label="Increase quantity"
      >
        <Plus className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
