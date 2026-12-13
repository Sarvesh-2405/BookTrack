import { motion } from 'framer-motion';

export default function LanguageSelector({
  variants,
  selectedVariantId,
  onSelect,
  groupId = 'default',
}) {
  if (!variants || variants.length === 0) return null;

  return (
    <div className="isolate flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
      {variants.map((variant) => {
        const isSelected = variant.id === selectedVariantId;
        const isOut = variant.stockQuantity <= 0;
        return (
          <button
            key={variant.id}
            type="button"
            onClick={() => onSelect(variant.id)}
            className={`relative px-2 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap border transition-colors ${
              isSelected
                ? 'text-white border-forest-800'
                : isOut
                ? 'bg-gray-50 text-charcoal-light border-gray-200 line-through'
                : 'bg-cream-50 text-charcoal border-cream-200 hover:border-forest-300'
            }`}
          >
            {isSelected && (
              <motion.span
                layoutId={`lang-pill-${groupId}`}
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="absolute inset-0 rounded-[7px] bg-forest-800 shadow-sm"
              />
            )}
            <span className="relative z-10">{variant.language}</span>
          </button>
        );
      })}
    </div>
  );
}
