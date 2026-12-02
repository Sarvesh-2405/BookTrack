export default function SummaryCard({
  title,
  value,
  subtitle,
  icon: Icon,
  tone = 'forest',
  onClick,
}) {
  const toneClasses = {
    forest: 'bg-forest-50 text-forest-700 border-forest-100',
    saffron: 'bg-saffron-50 text-saffron-600 border-saffron-100',
    danger: 'bg-red-50 text-red-600 border-red-100',
    cream: 'bg-cream-100 text-forest-800 border-cream-200',
  };

  const Component = onClick ? 'button' : 'div';

  return (
    <Component
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`w-full text-left bg-white border border-surface-border rounded-2xl p-4 shadow-card transition ${
        onClick ? 'hover:shadow-card-hover hover:border-forest-200 cursor-pointer' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wide text-charcoal-muted">
          {title}
        </span>
        {Icon && (
          <div
            className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 ${
              toneClasses[tone] || toneClasses.forest
            }`}
          >
            <Icon className="w-4 h-4" />
          </div>
        )}
      </div>
      <div className="mt-2.5 text-xl sm:text-2xl font-bold text-charcoal tracking-tight">
        {value}
      </div>
      {subtitle && <p className="mt-1 text-xs text-charcoal-light truncate">{subtitle}</p>}
    </Component>
  );
}
