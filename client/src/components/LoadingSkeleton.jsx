export function CardGridSkeleton({ count = 8 }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="bg-white border border-surface-border rounded-2xl p-3 animate-pulse"
        >
          <div className="aspect-[3/4] rounded-xl bg-gray-200 mb-3" />
          <div className="h-4 bg-gray-200 rounded w-4/5 mb-2" />
          <div className="h-3 bg-gray-100 rounded w-1/2 mb-3" />
          <div className="flex gap-1.5 mb-3">
            <div className="h-6 bg-gray-100 rounded-lg w-14" />
            <div className="h-6 bg-gray-100 rounded-lg w-14" />
          </div>
          <div className="flex items-center justify-between pt-2 border-t border-gray-100">
            <div className="h-5 bg-gray-200 rounded w-14" />
            <div className="h-8 bg-gray-200 rounded-xl w-20" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3 sm:gap-4">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="bg-white rounded-2xl p-4 border border-surface-border h-28">
            <div className="h-3 bg-gray-200 rounded w-2/3 mb-4" />
            <div className="h-7 bg-gray-200 rounded w-1/2" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-white rounded-2xl border border-surface-border h-80" />
        <div className="bg-white rounded-2xl border border-surface-border h-80" />
      </div>
    </div>
  );
}

export function TableSkeleton({ rows = 6 }) {
  return (
    <div className="bg-white rounded-2xl border border-surface-border p-4 space-y-3 animate-pulse">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-12 bg-gray-100 rounded-xl" />
      ))}
    </div>
  );
}
