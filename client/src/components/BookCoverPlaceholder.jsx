import { BookOpen } from 'lucide-react';

export default function BookCoverPlaceholder({ title, mini = false, className = '' }) {
  if (mini) {
    return (
      <div
        className={`w-full h-full bg-gradient-to-br from-forest-800 via-forest-900 to-forest-950 text-saffron-300 flex flex-col items-center justify-center p-1 select-none ${className}`}
      >
        <BookOpen className="w-4 h-4" />
      </div>
    );
  }

  return (
    <div
      className={`w-full h-full bg-gradient-to-br from-forest-800 via-forest-900 to-forest-950 text-cream-50 flex flex-col justify-end p-3 select-none relative overflow-hidden ${className}`}
    >
      <div className="absolute -right-5 -top-5 w-16 h-16 rounded-full bg-saffron-400/15" />
      <div className="my-auto pt-6 pb-2 space-y-2">
        <BookOpen className="w-4 h-4 text-saffron-300/80" />
        <p className="font-display text-xs sm:text-sm font-semibold leading-snug line-clamp-3 text-cream-50">
          {title}
        </p>
      </div>
      <div className="h-1 w-8 rounded-full bg-saffron-400/80" />
    </div>
  );
}
