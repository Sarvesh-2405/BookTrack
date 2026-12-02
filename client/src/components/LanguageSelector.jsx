export default function LanguageSelector({ variants, selectedVariantId, onSelect }) {
  if (!variants || variants.length === 0) return null;

  return (
    <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
      {variants.map((variant) => {
        const isSelected = variant.id === selectedVariantId;
        const isOut = variant.stockQuantity <= 0;
        return (
          <button
            key={variant.id}
            type="button"
            onClick={() => onSelect(variant.id)}
            className={`px-2 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap border transition ${
              isSelected
                ? 'bg-forest-800 text-white border-forest-800 shadow-sm'
                : isOut
                ? 'bg-gray-50 text-charcoal-light border-gray-200 line-through'
                : 'bg-cream-50 text-charcoal border-cream-200 hover:border-forest-300'
            }`}
          >
            {variant.language}
          </button>
        );
      })}
    </div>
  );
}
