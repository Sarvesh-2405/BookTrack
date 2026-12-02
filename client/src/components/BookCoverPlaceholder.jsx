import { BookOpen } from 'lucide-react';

export default function BookCoverPlaceholder({ title, language, className = '' }) {
  return (
    <div
      className={`w-full h-full bg-gradient-to-br from-forest-800 via-forest-900 to-forest-950 text-cream-50 flex flex-col justify-between p-3 select-none relative overflow-hidden ${className}`}
    >
      <div className="absolute -right-5 -top-5 w-16 h-16 rounded-full bg-saffron-400/15" />
      <div className="flex items-center justify-between">
        <span className="text-[9px] font-bold uppercase tracking-wider text-saffron-300 bg-white/10 px-1.5 py-0.5 rounded">
          {language || 'Book'}
        </span>
        <BookOpen className="w-3.5 h-3.5 text-saffron-300/80" />
      </div>
      <div className="my-auto py-1">
        <p className="font-display text-xs sm:text-sm font-semibold leading-snug line-clamp-3 text-cream-50">
          {title}
        </p>
      </div>
      <div className="h-1 w-8 rounded-full bg-saffron-400/80" />
    </div>
  );
}
