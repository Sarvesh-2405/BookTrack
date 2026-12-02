import { X, ArrowUp, ArrowDown, RotateCcw, GripVertical } from 'lucide-react';
import { useState } from 'react';
import { NAV_ICONS, useNavigationConfig } from '../context/NavigationContext';

export default function NavReorderModal({ open, onClose }) {
  const { navItems, moveItem, reorderItems, resetOrder } = useNavigationConfig();
  const [dragIdx, setDragIdx] = useState(null);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-[1px] p-0 sm:p-4">
      <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl border border-surface-border overflow-hidden animate-fade-up">
        <div className="px-5 py-4 border-b border-surface-border flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-charcoal">Arrange Menu Features</h3>
            <p className="text-xs text-charcoal-muted">
              Drag or use arrows to move icons in both mobile &amp; laptop menus
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-charcoal-light hover:bg-gray-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 space-y-2 max-h-[65vh] overflow-y-auto">
          {navItems.map((item, idx) => {
            const Icon = NAV_ICONS[item.iconKey];
            return (
              <div
                key={item.id}
                draggable
                onDragStart={() => setDragIdx(idx)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (dragIdx !== null && dragIdx !== idx) {
                    reorderItems(dragIdx, idx);
                  }
                  setDragIdx(null);
                }}
                onDragEnd={() => setDragIdx(null)}
                className={`flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border bg-cream-50/70 transition ${
                  dragIdx === idx ? 'border-forest-600 opacity-60' : 'border-cream-200'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <GripVertical className="w-4 h-4 text-charcoal-light cursor-grab shrink-0" />
                  <div className="w-8 h-8 rounded-lg bg-forest-800 text-saffron-300 flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-charcoal">{item.label}</p>
                    {item.desktopOnly && (
                      <span className="text-[10px] text-charcoal-light">Laptop sidebar only</span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveItem(item.id, 'up')}
                    className="p-1.5 rounded-lg border border-surface-border bg-white text-charcoal hover:bg-gray-50 disabled:opacity-35"
                    aria-label={`Move ${item.label} up`}
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === navItems.length - 1}
                    onClick={() => moveItem(item.id, 'down')}
                    className="p-1.5 rounded-lg border border-surface-border bg-white text-charcoal hover:bg-gray-50 disabled:opacity-35"
                    aria-label={`Move ${item.label} down`}
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="px-5 py-3.5 border-t border-surface-border bg-cream-50 flex items-center justify-between">
          <button
            type="button"
            onClick={resetOrder}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-charcoal-muted hover:text-charcoal hover:bg-white border border-transparent hover:border-surface-border transition"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Default
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-forest-800 text-white text-xs font-bold hover:bg-forest-900"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
