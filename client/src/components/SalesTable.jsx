import { Receipt, ChevronRight } from 'lucide-react';
import { formatCurrency, formatDateTime } from '../utils/formatters';

const STATUS_BADGES = {
  COMPLETED: 'bg-forest-50 text-forest-800 border-forest-200',
  PARTIALLY_RETURNED: 'bg-saffron-50 text-saffron-700 border-saffron-200',
  RETURNED: 'bg-gray-100 text-gray-700 border-gray-200',
  CANCELLED: 'bg-red-50 text-red-700 border-red-200',
};

export default function SalesTable({ sales, currency = 'INR', onSelectSale }) {
  return (
    <>
      {/* Mobile card list */}
      <div className="space-y-2.5 md:hidden">
        {sales.map((sale) => {
          const itemCount = sale.items.reduce((s, i) => s + i.quantity, 0);
          return (
            <button
              key={sale.id}
              type="button"
              onClick={() => onSelectSale(sale)}
              className="w-full text-left bg-white border border-surface-border rounded-2xl p-3.5 shadow-card hover:border-forest-300 transition"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-xs font-bold text-forest-800">{sale.receiptNumber}</span>
                  <p className="text-xs text-charcoal-light mt-0.5">
                    {formatDateTime(sale.createdAt)}
                  </p>
                </div>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                    STATUS_BADGES[sale.status] || STATUS_BADGES.COMPLETED
                  }`}
                >
                  {sale.status.replace('_', ' ')}
                </span>
              </div>

              <div className="mt-2.5 flex items-center justify-between pt-2 border-t border-surface-border">
                <div className="text-xs text-charcoal-muted">
                  <span>{itemCount} items</span>
                  <span className="mx-1.5">·</span>
                  <span className="font-semibold text-charcoal">{sale.paymentMethod}</span>
                  {sale.soldByName && (
                    <>
                      <span className="mx-1.5">·</span>
                      <span className="font-semibold text-forest-800">{sale.soldByName}</span>
                    </>
                  )}
                  {Number(sale.donation) > 0 && (
                    <>
                      <span className="mx-1.5">·</span>
                      <span className="font-semibold text-saffron-700">
                        +{formatCurrency(sale.donation, currency)} donation
                      </span>
                    </>
                  )}
                  {sale.customerName && (
                    <>
                      <span className="mx-1.5">·</span>
                      <span>{sale.customerName}</span>
                    </>
                  )}
                </div>
                <div className="flex items-center gap-1 font-bold text-sm text-charcoal">
                  <span>{formatCurrency(sale.totalAmount, currency)}</span>
                  <ChevronRight className="w-4 h-4 text-charcoal-light" />
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Desktop table */}
      <div className="hidden md:block bg-white border border-surface-border rounded-2xl shadow-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-cream-50 border-b border-surface-border text-[11px] font-bold uppercase tracking-wider text-charcoal-muted">
                <th className="py-3.5 px-4">Receipt #</th>
                <th className="py-3.5 px-4">Date & Time</th>
                <th className="py-3.5 px-4">Books</th>
                <th className="py-3.5 px-4">Sold By</th>
                <th className="py-3.5 px-4">Customer</th>
                <th className="py-3.5 px-4">Payment</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-border text-sm">
              {sales.map((sale) => {
                const totalQty = sale.items.reduce((s, i) => s + i.quantity, 0);
                const firstTitle = sale.items[0]?.bookTitleSnapshot || '-';
                const extraCount = sale.items.length - 1;
                return (
                  <tr
                    key={sale.id}
                    onClick={() => onSelectSale(sale)}
                    className="hover:bg-cream-50/70 cursor-pointer transition"
                  >
                    <td className="py-3 px-4 font-semibold text-forest-800 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <Receipt className="w-4 h-4 text-forest-600 shrink-0" />
                        <span>{sale.receiptNumber}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs text-charcoal-muted whitespace-nowrap">
                      {formatDateTime(sale.createdAt)}
                    </td>
                    <td className="py-3 px-4">
                      <div className="text-sm font-medium text-charcoal">
                        {firstTitle}
                        {extraCount > 0 && (
                          <span className="text-xs text-charcoal-muted"> +{extraCount} more</span>
                        )}
                      </div>
                      <div className="text-xs text-charcoal-light">{totalQty} copies</div>
                    </td>
                    <td className="py-3 px-4 text-xs font-semibold text-forest-800 whitespace-nowrap">
                      {sale.soldByName || sale.soldBy?.name || '-'}
                    </td>
                    <td className="py-3 px-4 text-xs text-charcoal-muted">
                      {sale.customerName || 'Walk-in'}
                      {sale.customerPhone && (
                        <div className="text-[11px] text-charcoal-light">{sale.customerPhone}</div>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded-lg bg-surface text-xs font-semibold text-charcoal">
                        {sale.paymentMethod}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                          STATUS_BADGES[sale.status] || STATUS_BADGES.COMPLETED
                        }`}
                      >
                        {sale.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-bold text-charcoal whitespace-nowrap">
                      <div>{formatCurrency(sale.totalAmount, currency)}</div>
                      {Number(sale.donation) > 0 && (
                        <div className="text-[11px] font-semibold text-saffron-700">
                          +{formatCurrency(sale.donation, currency)} donation
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
