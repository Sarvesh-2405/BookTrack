import { useEffect, useRef, useState } from 'react';
import { X, PackagePlus, History } from 'lucide-react';
import { variantsApi } from '../services/api';
import { useToast } from '../context/ToastContext';
import { formatDateTime } from '../utils/formatters';
import ResponsiveDrawer from './ResponsiveDrawer';

export default function QuickStockModal({ open, book, variant, onClose, onUpdated }) {
  const { showToast } = useToast();
  const [tab, setTab] = useState('update');
  const [mode, setMode] = useState('add');
  const [quantity, setQuantity] = useState('10');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [movements, setMovements] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  useEffect(() => {
    if (!open || !variant) return;
    setTab('update');
    setMode('add');
    setQuantity('10');
    setNotes('');
    setLoadingHistory(true);
    variantsApi
      .getMovements(variant.id)
      .then((res) => setMovements(res.movements || []))
      .catch(() => {})
      .finally(() => setLoadingHistory(false));
  }, [open, variant]);

  if (!open || !book || !variant) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (savingRef.current) return;
    const qtyNum = Number(quantity);
    if (Number.isNaN(qtyNum) || qtyNum < 0) {
      showToast('Enter a valid non-negative quantity.', 'error');
      return;
    }

    savingRef.current = true;
    setSaving(true);
    try {
      const updated = await variantsApi.updateStock(variant.id, {
        mode,
        quantity: qtyNum,
        notes,
      });
      showToast(
        `Stock updated to ${updated.stockQuantity} copies for ${book.title} (${variant.language}).`
      );
      window.dispatchEvent(new CustomEvent('booktrack:sync-needed'));
      onUpdated();
      onClose();
    } catch (err) {
      window.dispatchEvent(new CustomEvent('booktrack:sync-needed'));
      showToast(err.message || 'Failed to update stock.', 'error');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <ResponsiveDrawer
      open={open}
      onClose={onClose}
      maxWidthClass="sm:max-w-md"
      title={`Update Stock - ${book.title}`}
    >
      <div className="px-5 py-4 border-b border-surface-border flex items-center justify-between">
        <div className="min-w-0">
          <h3 className="text-base font-bold text-charcoal truncate">{book.title}</h3>
          <p className="text-xs text-charcoal-muted">
            {variant.language} · Current Stock:{' '}
            <span className="font-bold text-forest-800">{variant.stockQuantity}</span>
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

        <div className="flex border-b border-surface-border bg-cream-50 px-5 gap-4">
          <button
            type="button"
            onClick={() => setTab('update')}
            className={`py-2.5 text-xs font-bold border-b-2 flex items-center gap-1.5 transition ${
              tab === 'update'
                ? 'border-forest-800 text-forest-800'
                : 'border-transparent text-charcoal-muted'
            }`}
          >
            <PackagePlus className="w-3.5 h-3.5" />
            Update Stock
          </button>
          <button
            type="button"
            onClick={() => setTab('history')}
            className={`py-2.5 text-xs font-bold border-b-2 flex items-center gap-1.5 transition ${
              tab === 'history'
                ? 'border-forest-800 text-forest-800'
                : 'border-transparent text-charcoal-muted'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            Stock History ({movements.length})
          </button>
        </div>

        {tab === 'update' ? (
          <form onSubmit={handleSubmit} className="p-5 space-y-4">
            <div className="grid grid-cols-3 gap-2">
              {[
                { value: 'add', label: '+ Add Stock' },
                { value: 'subtract', label: '- Remove' },
                { value: 'set', label: 'Set Exact' },
              ].map((m) => (
                <button
                  key={m.value}
                  type="button"
                  onClick={() => setMode(m.value)}
                  className={`py-2 rounded-xl text-xs font-bold border transition ${
                    mode === m.value
                      ? 'bg-forest-800 text-white border-forest-800'
                      : 'bg-white text-charcoal border-surface-border hover:bg-cream-50'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {mode === 'add' && (
              <div className="flex gap-2">
                {[5, 10, 20, 50].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setQuantity(String(preset))}
                    className={`flex-1 py-1.5 rounded-xl text-xs font-semibold border transition ${
                      Number(quantity) === preset
                        ? 'bg-saffron-100 border-saffron-400 text-saffron-700'
                        : 'bg-cream-50 border-cream-200 text-charcoal hover:bg-cream-100'
                    }`}
                  >
                    +{preset}
                  </button>
                ))}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-charcoal mb-1">Quantity</label>
              <input
                type="number"
                min="0"
                required
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-surface-border text-sm font-bold focus:outline-none focus:border-forest-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-charcoal mb-1">
                Note (Optional)
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. New publisher batch arrived"
                className="w-full px-3.5 py-2.5 rounded-xl border border-surface-border text-sm focus:outline-none focus:border-forest-600"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl border border-surface-border text-sm font-semibold text-charcoal"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2.5 rounded-xl bg-forest-800 hover:bg-forest-900 text-white text-sm font-bold disabled:opacity-60"
              >
                {saving ? 'Updating...' : 'Apply Update'}
              </button>
            </div>
          </form>
        ) : (
          <div className="p-5 max-h-80 overflow-y-auto space-y-2.5">
            {loadingHistory ? (
              <p className="text-xs text-charcoal-muted text-center py-6">Loading history...</p>
            ) : movements.length === 0 ? (
              <p className="text-xs text-charcoal-muted text-center py-6">
                No stock movements recorded yet.
              </p>
            ) : (
              movements.map((mv) => (
                <div
                  key={mv.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl bg-cream-50 border border-cream-200 text-xs"
                >
                  <div>
                    <span className="font-bold text-charcoal">{mv.movementType}</span>
                    {mv.notes && <p className="text-charcoal-muted mt-0.5">{mv.notes}</p>}
                    <p className="text-[11px] text-charcoal-light mt-0.5">
                      {formatDateTime(mv.createdAt)}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <span
                      className={`font-bold text-sm ${
                        mv.quantity > 0 ? 'text-forest-700' : 'text-red-600'
                      }`}
                    >
                      {mv.quantity > 0 ? `+${mv.quantity}` : mv.quantity}
                    </span>
                    <p className="text-[11px] text-charcoal-light">
                      {mv.previousQuantity} → {mv.newQuantity}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
    </ResponsiveDrawer>
  );
}
