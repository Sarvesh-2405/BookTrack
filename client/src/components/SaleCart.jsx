import { useRef, useState } from 'react';
import { useAutoAnimate } from '@formkit/auto-animate/react';
import {
  ShoppingBag,
  Trash2,
  CreditCard,
  Banknote,
  Smartphone,
  Wallet,
  CheckCircle2,
  User,
  Phone,
  ChevronDown,
  ChevronUp,
  X,
  UserCheck,
  HeartHandshake,
} from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { salesApi } from '../services/api';
import { notifySyncNeeded } from '../hooks/useLiveSync';
import { formatCurrency, PAYMENT_METHODS } from '../utils/formatters';
import QuantitySelector from './QuantitySelector';
import BookCoverImage from './BookCoverImage';
import AnimatedNumber from './AnimatedNumber';

const PAYMENT_ICONS = {
  CASH: Banknote,
  UPI: Smartphone,
  CARD: CreditCard,
  OTHER: Wallet,
};

export default function SaleCart({ onSaleCompleted, onClose }) {
  const { shop } = useAuth();
  const { showToast } = useToast();
  const {
    items,
    discount,
    setDiscount,
    donation,
    setDonation,
    customerName,
    setCustomerName,
    customerPhone,
    setCustomerPhone,
    paymentMethod,
    setPaymentMethod,
    soldByName,
    setSoldByName,
    checkoutKey,
    totals,
    updateQuantity,
    removeItem,
    clearCart,
  } = useCart();

  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [cartListRef] = useAutoAnimate({ duration: 200 });
  const [showExtras, setShowExtras] = useState(
    Boolean(customerName || customerPhone || Number(discount) > 0)
  );

  const handleCompleteSale = async () => {
    if (submittingRef.current) return;
    if (items.length === 0) {
      showToast('Add at least one book to complete the sale.', 'error');
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    try {
      const completedSale = await salesApi.create(
        {
          items: items.map((it) => ({
            variantId: it.variantId,
            quantity: it.quantity,
          })),
          discount: Number(discount) || 0,
          donation: Number(donation) || 0,
          expectedSubtotal: totals.subtotal,
          soldByName: soldByName.trim() || null,
          customerName: customerName.trim() || null,
          customerPhone: customerPhone.trim() || null,
          paymentMethod,
        },
        checkoutKey
      );

      clearCart();
      notifySyncNeeded();
      showToast(`Sale ${completedSale.receiptNumber} completed!`);
      if (onSaleCompleted) {
        onSaleCompleted(completedSale);
      }
    } catch (err) {
      // Refresh catalog immediately so another seller's concurrent sale/stock/price change is reflected
      notifySyncNeeded();
      showToast(err.message || 'Failed to complete sale.', 'error');
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-white border border-surface-border rounded-2xl shadow-card flex flex-col h-full">
      <div className="px-4 py-3.5 border-b border-surface-border flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-forest-800 text-white flex items-center justify-center">
            <ShoppingBag className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-charcoal">Current Sale Cart</h2>
            <p className="text-[11px] text-charcoal-light">
              {totals.totalItems} {totals.totalItems === 1 ? 'book' : 'books'} selected
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {items.length > 0 && (
            <button
              type="button"
              onClick={clearCart}
              className="text-xs font-semibold text-red-600 hover:text-red-700 px-2.5 py-1.5 rounded-lg hover:bg-red-50 transition whitespace-nowrap"
            >
              Clear
            </button>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-full bg-gray-100 hover:bg-gray-200 text-charcoal transition"
              aria-label="Close cart"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {items.length === 0 ? (
        <div className="p-8 text-center my-auto">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-cream-100 text-forest-700 flex items-center justify-center mb-3">
            <ShoppingBag className="w-6 h-6" />
          </div>
          <p className="text-sm font-semibold text-charcoal">Your sale cart is empty</p>
          <p className="text-xs text-charcoal-muted mt-1">
            Tap &ldquo;+ Add&rdquo; on any book card to start billing.
          </p>
        </div>
      ) : (
        <>
          <div
            ref={cartListRef}
            className="flex-1 overflow-y-auto divide-y divide-surface-border max-h-[340px] lg:max-h-[380px] px-4"
          >
            {items.map((item) => {
              return (
                <div key={item.variantId} className="py-3 flex items-center gap-3">
                  <div className="w-11 h-14 rounded-lg overflow-hidden bg-cream-50 border border-cream-200 shrink-0">
                    <BookCoverImage coverImage={item.coverImage} title={item.title} mini />
                  </div>

                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-charcoal truncate">{item.title}</p>
                    <p className="text-xs text-charcoal-muted">
                      {item.language} · {formatCurrency(item.unitPrice, shop?.currency)} each
                    </p>
                    <div className="mt-1.5 flex items-center justify-between gap-2">
                      <QuantitySelector
                        quantity={item.quantity}
                        maxStock={item.maxStock}
                        onChange={(next) => updateQuantity(item.variantId, next)}
                        size="sm"
                      />
                      <span className="text-sm font-bold text-charcoal">
                        {formatCurrency(item.unitPrice * item.quantity, shop?.currency)}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => removeItem(item.variantId)}
                    className="p-1.5 rounded-lg text-charcoal-light hover:text-red-600 hover:bg-red-50 transition"
                    aria-label="Remove item"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>

          <div className="p-4 border-t border-surface-border space-y-3 bg-cream-50/60 rounded-b-2xl">
            <button
              type="button"
              onClick={() => setShowExtras((s) => !s)}
              className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-white border border-surface-border text-xs font-semibold text-forest-800 hover:bg-cream-50 transition"
            >
              <span>
                {customerName || customerPhone || Number(discount) > 0
                  ? 'Customer / Discount Added'
                  : '+ Add Customer / Discount (Optional)'}
              </span>
              {showExtras ? (
                <ChevronUp className="w-4 h-4 text-charcoal-light" />
              ) : (
                <ChevronDown className="w-4 h-4 text-charcoal-light" />
              )}
            </button>

            {showExtras && (
              <div className="space-y-2.5 p-3 rounded-xl bg-white border border-surface-border animate-fade-up">
                <div className="grid grid-cols-2 gap-2">
                  <div className="relative">
                    <User className="w-3.5 h-3.5 text-charcoal-light absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Customer name"
                      className="w-full pl-8 pr-2.5 py-2 bg-cream-50/50 border border-surface-border rounded-xl text-xs focus:outline-none focus:border-forest-600"
                    />
                  </div>
                  <div className="relative">
                    <Phone className="w-3.5 h-3.5 text-charcoal-light absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="tel"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="Phone"
                      className="w-full pl-8 pr-2.5 py-2 bg-cream-50/50 border border-surface-border rounded-xl text-xs focus:outline-none focus:border-forest-600"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs text-charcoal-muted">
                  <span className="font-semibold">Discount (₹)</span>
                  <input
                    type="number"
                    min="0"
                    max={totals.subtotal}
                    step="1"
                    value={discount || ''}
                    onChange={(e) => setDiscount(e.target.value)}
                    placeholder="0"
                    className="w-24 text-right px-2.5 py-1.5 bg-cream-50/50 border border-surface-border rounded-lg text-xs font-semibold text-charcoal focus:outline-none focus:border-forest-600"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wide text-charcoal-muted mb-1">
                Donation (₹ · Optional)
              </label>
              <div className="flex items-center gap-1.5">
                <div className="relative flex-1">
                  <HeartHandshake className="w-3.5 h-3.5 text-saffron-600 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={donation || ''}
                    onChange={(e) => setDonation(e.target.value)}
                    placeholder="0"
                    className="w-full pl-8 pr-3 py-2 bg-white border border-surface-border rounded-xl text-xs font-semibold text-charcoal focus:outline-none focus:border-forest-600"
                  />
                </div>
                {[10, 20, 50, 100].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setDonation((Number(donation) || 0) + preset)}
                    className="px-2 py-2 rounded-xl bg-saffron-50 hover:bg-saffron-100 border border-saffron-200 text-[11px] font-bold text-forest-900 shrink-0 transition"
                  >
                    +{preset}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wide text-charcoal-muted mb-1">
                Sold By (Seller Name)
              </label>
              <div className="relative">
                <UserCheck className="w-3.5 h-3.5 text-forest-700 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  maxLength={120}
                  value={soldByName}
                  onChange={(e) => setSoldByName(e.target.value)}
                  placeholder="Enter your name (e.g. Ramesh) — saved for Excel"
                  className="w-full pl-8 pr-3 py-2 bg-white border border-surface-border rounded-xl text-xs font-semibold text-charcoal focus:outline-none focus:border-forest-600"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wide text-charcoal-muted mb-1.5">
                Payment Method
              </label>
              <div className="grid grid-cols-4 gap-1.5">
                {PAYMENT_METHODS.map((pm) => {
                  const Icon = PAYMENT_ICONS[pm.value];
                  const active = paymentMethod === pm.value;
                  return (
                    <button
                      key={pm.value}
                      type="button"
                      onClick={() => setPaymentMethod(pm.value)}
                      className={`flex flex-col items-center justify-center py-2 px-1 rounded-xl border text-[11px] font-semibold transition ${
                        active
                          ? 'bg-forest-800 text-white border-forest-800 shadow-sm'
                          : 'bg-white text-charcoal border-surface-border hover:bg-cream-50'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 mb-0.5" />
                      {pm.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1 text-xs pt-1">
              {(Number(totals.discount) > 0 || Number(totals.donation) > 0) && (
                <div className="flex justify-between text-charcoal-muted">
                  <span>Subtotal ({totals.totalItems} items)</span>
                  <span className="font-semibold text-charcoal">
                    {formatCurrency(totals.subtotal, shop?.currency)}
                  </span>
                </div>
              )}
              {Number(totals.discount) > 0 && (
                <div className="flex justify-between text-forest-700">
                  <span>Discount</span>
                  <span>-{formatCurrency(totals.discount, shop?.currency)}</span>
                </div>
              )}
              {Number(totals.donation) > 0 && (
                <div className="flex justify-between text-saffron-700 font-semibold">
                  <span>Donation</span>
                  <span>+{formatCurrency(totals.donation, shop?.currency)}</span>
                </div>
              )}

              <div className="flex justify-between items-center pt-1.5 border-t border-surface-border">
                <span className="text-sm font-bold text-charcoal">
                  Total ({totals.totalItems} {totals.totalItems === 1 ? 'book' : 'books'})
                </span>
                <AnimatedNumber
                  value={totals.finalAmount}
                  currency={shop?.currency || 'INR'}
                  className="text-xl font-extrabold text-forest-800"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={handleCompleteSale}
              disabled={submitting}
              className="w-full py-3 px-4 rounded-xl bg-forest-800 hover:bg-forest-900 active:scale-[0.99] text-white font-bold text-sm shadow-sm flex items-center justify-center gap-2 disabled:opacity-60 transition"
            >
              <CheckCircle2 className="w-4 h-4 text-saffron-300" />
              <span>{submitting ? 'Completing Sale...' : 'Complete Sale'}</span>
            </button>
          </div>
        </>
      )}
    </div>
  );
}
