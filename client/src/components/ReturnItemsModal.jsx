import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, RotateCcw } from 'lucide-react';
import { salesApi } from '../services/api';
import { notifySyncNeeded } from '../hooks/useLiveSync';
import { useToast } from '../context/ToastContext';
import { formatCurrency } from '../utils/formatters';

export default function ReturnItemsModal({ open, sale, currency = 'INR', onClose, onCompleted }) {
  const { showToast } = useToast();
  const [quantities, setQuantities] = useState({});
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);

  useEffect(() => {
    if (!open || !sale) return;
    const init = {};
    for (const item of sale.items || []) {
      init[item.id] = 0;
    }
    setQuantities(init);
    setReason('');
  }, [open, sale]);

  if (!open || !sale) return null;

  const returnableItems = (sale.items || []).filter(
    (it) => it.quantity - it.returnedQuantity > 0
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submittingRef.current) return;
    const selected = returnableItems
      .map((it) => ({
        saleItemId: it.id,
        quantity: Number(quantities[it.id] || 0),
      }))
      .filter((x) => x.quantity > 0);

    if (selected.length === 0) {
      showToast('Select at least one book quantity to return.', 'error');
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    try {
      const updated = await salesApi.returnItems(sale.id, {
        reason,
        items: selected,
      });
      showToast('Return processed and stock restored.');
      notifySyncNeeded();
      onCompleted(updated);
      onClose();
    } catch (err) {
      notifySyncNeeded();
      showToast(err.message || 'Failed to process return.', 'error');
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[9995] flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4">
      <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl border border-surface-border p-5 animate-fade-up">
        <div className="flex items-center justify-between pb-3 border-b border-surface-border">
          <div className="flex items-center gap-2">
            <RotateCcw className="w-4 h-4 text-saffron-600" />
            <h3 className="text-base font-bold text-charcoal">Return Books · {sale.receiptNumber}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-charcoal-light hover:bg-gray-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <div className="space-y-2 max-h-60 overflow-y-auto">
            {returnableItems.map((item) => {
              const maxReturnable = item.quantity - item.returnedQuantity;
              return (
                <div
                  key={item.id}
                  className="p-3 rounded-xl bg-cream-50 border border-cream-200 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-charcoal truncate">
                      {item.bookTitleSnapshot}
                    </p>
                    <p className="text-xs text-charcoal-muted">
                      {item.languageSnapshot} · {formatCurrency(item.unitPrice, currency)} · Max{' '}
                      {maxReturnable}
                    </p>
                  </div>
                  <input
                    type="number"
                    min="0"
                    max={maxReturnable}
                    value={quantities[item.id] ?? 0}
                    onChange={(e) =>
                      setQuantities((prev) => ({
                        ...prev,
                        [item.id]: Math.min(maxReturnable, Math.max(0, Number(e.target.value))),
                      }))
                    }
                    className="w-16 px-2.5 py-1.5 rounded-lg border border-surface-border bg-white text-center text-sm font-bold"
                  />
                </div>
              );
            })}
          </div>

          <div>
            <label className="block text-xs font-semibold text-charcoal mb-1">
              Reason (Optional)
            </label>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Customer exchanged language edition"
              className="w-full px-3 py-2 rounded-xl border border-surface-border text-sm"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-surface-border text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-xl bg-forest-800 text-white text-xs font-bold hover:bg-forest-900 disabled:opacity-60"
            >
              {submitting ? 'Processing...' : 'Confirm Return & Restore Stock'}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
