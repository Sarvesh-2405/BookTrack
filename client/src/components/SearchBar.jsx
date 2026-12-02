import { Search, X } from 'lucide-react';

export default function SearchBar({
  value,
  onChange,
  placeholder = 'Search books by title, author, or ISBN...',
  className = '',
  autoFocus = false,
}) {
  return (
    <div className={`relative ${className}`}>
      <Search className="w-4 h-4 text-charcoal-light absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoFocus={autoFocus}
        className="w-full pl-10 pr-9 py-2.5 bg-white border border-surface-border rounded-xl text-sm text-charcoal placeholder:text-charcoal-light focus:outline-none focus:ring-2 focus:ring-forest-600/20 focus:border-forest-600 transition"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-charcoal-light hover:text-charcoal hover:bg-gray-100"
          aria-label="Clear search"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
}
