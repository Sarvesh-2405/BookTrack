import { createPortal } from 'react-dom';
import { X, Printer, Download, RotateCcw, Ban, MessageCircle } from 'lucide-react';
import { jsPDF } from 'jspdf';
import { useAuth } from '../context/AuthContext';
import { formatCurrency, formatDateTime } from '../utils/formatters';

export default function ReceiptModal({
  open,
  sale,
  onClose,
  onNewSale,
  onRequestCancel,
  onRequestReturn,
}) {
  const { shop } = useAuth();
  if (!open || !sale) return null;

  const shopInfo = sale.shop || shop;
  const currency = shopInfo?.currency || 'INR';

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPdf = () => {
    const doc = new jsPDF({ unit: 'pt', format: 'a5' });
    let y = 36;
    const left = 28;
    const right = 392;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(15);
    doc.text(shopInfo?.shopName || 'BookTrack Stall', left, y);
    y += 16;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    if (shopInfo?.address) {
      doc.text(shopInfo.address, left, y);
      y += 13;
    }
    if (shopInfo?.contactNumber) {
      doc.text(`Phone: ${shopInfo.contactNumber}`, left, y);
      y += 13;
    }

    y += 6;
    doc.line(left, y, right, y);
    y += 16;

    doc.setFont('helvetica', 'bold');
    doc.text(`Receipt: ${sale.receiptNumber}`, left, y);
    doc.setFont('helvetica', 'normal');
    doc.text(formatDateTime(sale.createdAt), right, y, { align: 'right' });
    y += 14;

    doc.text(`Payment: ${sale.paymentMethod}`, left, y);
    if (sale.soldByName) {
      doc.text(`Sold By: ${sale.soldByName}`, 210, y, { align: 'center' });
    }
    if (sale.customerName) {
      doc.text(`Customer: ${sale.customerName}`, right, y, { align: 'right' });
    }
    y += 14;
    doc.line(left, y, right, y);
    y += 16;

    doc.setFont('helvetica', 'bold');
    doc.text('Book / Language', left, y);
    doc.text('Qty', 270, y, { align: 'right' });
    doc.text('Price', 325, y, { align: 'right' });
    doc.text('Total', right, y, { align: 'right' });
    y += 10;
    doc.line(left, y, right, y);
    y += 14;

    doc.setFont('helvetica', 'normal');
    for (const item of sale.items || []) {
      const label = `${item.bookTitleSnapshot} (${item.languageSnapshot})`;
      const wrapped = doc.splitTextToSize(label, 210);
      doc.text(wrapped, left, y);
      doc.text(String(item.quantity), 270, y, { align: 'right' });
      doc.text(`Rs.${Number(item.unitPrice).toFixed(2)}`, 325, y, { align: 'right' });
      doc.text(`Rs.${Number(item.subtotal).toFixed(2)}`, right, y, { align: 'right' });
      y += Math.max(16, wrapped.length * 12 + 4);
    }

    doc.line(left, y, right, y);
    y += 16;

    doc.text('Subtotal:', 290, y);
    doc.text(`Rs.${Number(sale.subtotal).toFixed(2)}`, right, y, { align: 'right' });
    y += 14;

    if (Number(sale.discount) > 0) {
      doc.text('Discount:', 290, y);
      doc.text(`-Rs.${Number(sale.discount).toFixed(2)}`, right, y, { align: 'right' });
      y += 14;
    }

    if (Number(sale.donation) > 0) {
      doc.text('Donation:', 290, y);
      doc.text(`+Rs.${Number(sale.donation).toFixed(2)}`, right, y, { align: 'right' });
      y += 14;
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text('Total Amount:', 260, y);
    doc.text(`Rs.${Number(sale.totalAmount).toFixed(2)}`, right, y, { align: 'right' });
    y += 26;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text('Thank you! BookTrack — Every Book. Every Sale. Every Record.', 210, y, {
      align: 'center',
    });

    doc.save(`${sale.receiptNumber}.pdf`);
  };

  const handleShareWhatsApp = () => {
    const lines = [
      `*${shopInfo?.shopName || 'BookTrack Stall'}*`,
      `Receipt: ${sale.receiptNumber}`,
      `Date: ${formatDateTime(sale.createdAt)}`,
      '',
      ...(sale.items || []).map(
        (it) =>
          `• ${it.bookTitleSnapshot} (${it.languageSnapshot}) × ${it.quantity} = ${formatCurrency(
            it.subtotal,
            currency
          )}`
      ),
      '',
      ...(Number(sale.discount) > 0
        ? [`Discount: -${formatCurrency(sale.discount, currency)}`]
        : []),
      ...(Number(sale.donation) > 0
        ? [`Donation: +${formatCurrency(sale.donation, currency)}`]
        : []),
      `*Total: ${formatCurrency(sale.totalAmount, currency)}* (${sale.paymentMethod})`,
      '',
      'Thank you for visiting!',
    ];
    const encoded = encodeURIComponent(lines.join('\n'));
    const digits = (sale.customerPhone || '').replace(/\D/g, '');
    const phonePath =
      digits.length === 10 ? `91${digits}` : digits.length > 10 ? digits : '';
    const url = phonePath
      ? `https://wa.me/${phonePath}?text=${encoded}`
      : `https://wa.me/?text=${encoded}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const canModify = sale.status === 'COMPLETED' || sale.status === 'PARTIALLY_RETURNED';

  return createPortal(
    <div className="fixed inset-0 z-[9990] flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4">
      <div className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl border border-surface-border max-h-[92vh] flex flex-col animate-fade-up">
        <div className="px-5 py-3.5 border-b border-surface-border flex items-center justify-between no-print">
          <h3 className="text-base font-bold text-charcoal">Sale Receipt</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-charcoal-light hover:bg-gray-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div id="printable-receipt" className="p-5 overflow-y-auto space-y-4">
          <div className="text-center border-b border-dashed border-surface-border pb-4">
            <h2 className="font-display text-xl font-bold text-forest-900">
              {shopInfo?.shopName || 'BookTrack Stall'}
            </h2>
            {shopInfo?.address && (
              <p className="text-xs text-charcoal-muted mt-0.5">{shopInfo.address}</p>
            )}
            {shopInfo?.contactNumber && (
              <p className="text-xs text-charcoal-muted">Tel: {shopInfo.contactNumber}</p>
            )}
            <div className="mt-2 inline-flex items-center gap-2 px-3 py-1 rounded-full bg-forest-50 text-forest-800 text-xs font-bold">
              <span>{sale.receiptNumber}</span>
              <span>·</span>
              <span>{sale.status.replace('_', ' ')}</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs text-charcoal-muted">
            <div>
              <span className="block text-[10px] uppercase tracking-wider text-charcoal-light">
                Date & Time
              </span>
              <span className="font-semibold text-charcoal">{formatDateTime(sale.createdAt)}</span>
            </div>
            <div className="text-right">
              <span className="block text-[10px] uppercase tracking-wider text-charcoal-light">
                Payment
              </span>
              <span className="font-semibold text-charcoal">{sale.paymentMethod}</span>
            </div>
            {(sale.customerName || sale.customerPhone || sale.soldByName) && (
              <>
                {sale.soldByName && (
                  <div className={sale.customerName || sale.customerPhone ? 'pt-1' : 'col-span-2 pt-1'}>
                    <span className="block text-[10px] uppercase tracking-wider text-charcoal-light">
                      Sold By
                    </span>
                    <span className="font-semibold text-charcoal">{sale.soldByName}</span>
                  </div>
                )}
                {(sale.customerName || sale.customerPhone) && (
                  <div className={sale.soldByName ? 'pt-1 text-right' : 'col-span-2 pt-1'}>
                    <span className="block text-[10px] uppercase tracking-wider text-charcoal-light">
                      Customer
                    </span>
                    <span className="font-semibold text-charcoal">
                      {sale.customerName || 'Walk-in'}{' '}
                      {sale.customerPhone ? `(${sale.customerPhone})` : ''}
                    </span>
                  </div>
                )}
              </>
            )}
          </div>

          <div className="border-t border-b border-surface-border divide-y divide-surface-border">
            {(sale.items || []).map((item) => (
              <div key={item.id} className="py-2.5 flex items-start justify-between gap-3 text-sm">
                <div>
                  <p className="font-semibold text-charcoal">{item.bookTitleSnapshot}</p>
                  <p className="text-xs text-charcoal-muted">
                    {item.languageSnapshot} · {item.quantity} ×{' '}
                    {formatCurrency(item.unitPrice, currency)}
                    {item.returnedQuantity > 0 && (
                      <span className="ml-2 text-saffron-700 font-semibold">
                        ({item.returnedQuantity} returned)
                      </span>
                    )}
                  </p>
                </div>
                <span className="font-bold text-charcoal whitespace-nowrap">
                  {formatCurrency(item.subtotal, currency)}
                </span>
              </div>
            ))}
          </div>

          <div className="space-y-1.5 text-sm">
            <div className="flex justify-between text-charcoal-muted">
              <span>Subtotal</span>
              <span>{formatCurrency(sale.subtotal, currency)}</span>
            </div>
            {Number(sale.discount) > 0 && (
              <div className="flex justify-between text-forest-700">
                <span>Discount</span>
                <span>-{formatCurrency(sale.discount, currency)}</span>
              </div>
            )}
            {Number(sale.donation) > 0 && (
              <div className="flex justify-between text-saffron-700 font-semibold">
                <span>Donation</span>
                <span>+{formatCurrency(sale.donation, currency)}</span>
              </div>
            )}
            <div className="flex justify-between text-base font-extrabold text-charcoal pt-1.5 border-t border-surface-border">
              <span>Total Amount</span>
              <span className="text-forest-800">{formatCurrency(sale.totalAmount, currency)}</span>
            </div>
          </div>

          {sale.adjustments && sale.adjustments.length > 0 && (
            <div className="bg-saffron-50 border border-saffron-200 rounded-xl p-3 text-xs space-y-1">
              <p className="font-bold text-saffron-800">Adjustments / Returns</p>
              {sale.adjustments.map((adj) => (
                <div key={adj.id} className="flex justify-between text-charcoal-muted">
                  <span>
                    {adj.adjustmentType}: {adj.reason || 'Processed'}
                  </span>
                  <span className="font-semibold text-charcoal">
                    Refund {formatCurrency(adj.refundAmount, currency)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-surface-border bg-cream-50/70 flex flex-wrap items-center justify-between gap-2 no-print rounded-b-2xl">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-surface-border bg-white text-xs font-semibold text-charcoal hover:bg-gray-50"
            >
              <Printer className="w-3.5 h-3.5" />
              Print
            </button>
            <button
              type="button"
              onClick={handleDownloadPdf}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-surface-border bg-white text-xs font-semibold text-charcoal hover:bg-gray-50"
            >
              <Download className="w-3.5 h-3.5" />
              PDF
            </button>
            <button
              type="button"
              onClick={handleShareWhatsApp}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              WhatsApp
            </button>
          </div>

          <div className="flex items-center gap-2">
            {canModify && onRequestReturn && (
              <button
                type="button"
                onClick={() => onRequestReturn(sale)}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-saffron-50 text-saffron-700 border border-saffron-200 text-xs font-semibold hover:bg-saffron-100"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Return
              </button>
            )}
            {canModify && onRequestCancel && (
              <button
                type="button"
                onClick={() => onRequestCancel(sale)}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-red-50 text-red-700 border border-red-200 text-xs font-semibold hover:bg-red-100"
              >
                <Ban className="w-3.5 h-3.5" />
                Cancel Sale
              </button>
            )}
            {onNewSale && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onNewSale();
                }}
                className="px-4 py-2 rounded-xl bg-forest-800 text-white text-xs font-bold hover:bg-forest-900"
              >
                New Sale
              </button>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
