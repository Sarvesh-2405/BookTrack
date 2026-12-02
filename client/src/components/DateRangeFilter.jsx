import { Calendar } from 'lucide-react';

const PRESETS = [
  { value: 'today', label: 'Today' },
  { value: 'yesterday', label: 'Yesterday' },
  { value: '7d', label: 'Last 7 Days' },
  { value: '30d', label: 'Last 30 Days' },
  { value: 'all', label: 'All Time' },
  { value: 'custom', label: 'Custom' },
];

export default function DateRangeFilter({
  period,
  onPeriodChange,
  startDate,
  endDate,
  onStartDateChange,
  onEndDateChange,
  presets = PRESETS,
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
        {presets.map((p) => (
          <button
            key={p.value}
            type="button"
            onClick={() => onPeriodChange(p.value)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap border transition ${
              period === p.value
                ? 'bg-forest-800 text-white border-forest-800'
                : 'bg-white text-charcoal border-surface-border hover:bg-cream-50'
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      {period === 'custom' && (
        <div className="flex flex-wrap items-center gap-2 bg-white border border-surface-border rounded-xl px-3 py-1.5">
          <Calendar className="w-3.5 h-3.5 text-charcoal-light" />
          <input
            type="date"
            value={startDate}
            onChange={(e) => onStartDateChange(e.target.value)}
            className="text-xs font-medium text-charcoal focus:outline-none"
          />
          <span className="text-xs text-charcoal-light">to</span>
          <input
            type="date"
            value={endDate}
            onChange={(e) => onEndDateChange(e.target.value)}
            className="text-xs font-medium text-charcoal focus:outline-none"
          />
        </div>
      )}
    </div>
  );
}
