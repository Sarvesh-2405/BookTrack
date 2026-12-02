export default function StockStatusBadge({ stockQuantity, lowStockThreshold = 5, compact = false }) {
  if (stockQuantity <= 0) {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-red-50 text-red-700 border border-red-200">
        <span className="w-1.5 h-1.5 rounded-full bg-red-500" />
        {compact ? 'Out' : 'Out of stock'}
      </span>
    );
  }

  if (stockQuantity <= lowStockThreshold) {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-saffron-50 text-saffron-700 border border-saffron-200">
        <span className="w-1.5 h-1.5 rounded-full bg-saffron-500" />
        {compact ? `${stockQuantity} left` : `Low (${stockQuantity} left)`}
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-forest-50 text-forest-700 border border-forest-200">
      <span className="w-1.5 h-1.5 rounded-full bg-forest-600" />
      {compact ? `${stockQuantity}` : `${stockQuantity} copies`}
    </span>
  );
}
