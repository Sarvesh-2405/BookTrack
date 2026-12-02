import { BookOpen } from 'lucide-react';

export default function EmptyState({
  icon: Icon = BookOpen,
  title,
  description,
  action,
}) {
  return (
    <div className="bg-white border border-surface-border rounded-2xl p-8 sm:p-12 text-center shadow-card">
      <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-forest-50 border border-forest-100 flex items-center justify-center text-forest-700">
        <Icon className="w-7 h-7" />
      </div>
      <h3 className="text-base sm:text-lg font-semibold text-charcoal">{title}</h3>
      {description && (
        <p className="text-sm text-charcoal-muted mt-1.5 max-w-md mx-auto">{description}</p>
      )}
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}
