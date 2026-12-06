import { useCallback, useEffect, useRef, useState } from 'react';
import { Receipt } from 'lucide-react';
import { salesApi } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useLiveSync } from '../hooks/useLiveSync';
import SearchBar from '../components/SearchBar';
import DateRangeFilter from '../components/DateRangeFilter';
import SalesTable from '../components/SalesTable';
import ReceiptModal from '../components/ReceiptModal';
import ReturnItemsModal from '../components/ReturnItemsModal';
import ConfirmDialog from '../components/ConfirmDialog';
import EmptyState from '../components/EmptyState';
import { TableSkeleton } from '../components/LoadingSkeleton';

export default function SalesHistoryPage() {
  const { shop } = useAuth();
  const { showToast } = useToast();

  const [sales, setSales] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);

  const [period, setPeriod] = useState('30d');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);

  const [selectedSale, setSelectedSale] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelling, setCancelling] = useState(false);
  const cancellingRef = useRef(false);
  const requestIdRef = useRef(0);
  const [returnTarget, setReturnTarget] = useState(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 250);
    return () => clearTimeout(t);
  }, [search]);

  const fetchSales = useCallback(
    async ({ silent = false } = {}) => {
      const reqId = ++requestIdRef.current;
      if (!silent) {
        setLoading(true);
      }
      try {
        const data = await salesApi.list({
          period,
          startDate: period === 'custom' ? startDate : undefined,
          endDate: period === 'custom' ? endDate : undefined,
          paymentMethod,
          search: debouncedSearch,
          page,
          limit: 20,
        });
        if (reqId !== requestIdRef.current) return;
        setSales(data.items || []);
        setPagination(data.pagination || { page: 1, totalPages: 1, total: 0 });
      } catch (err) {
        if (!silent) {
          showToast(err.message || 'Failed to load sales history.', 'error');
        }
      } finally {
        if (reqId === requestIdRef.current && !silent) {
          setLoading(false);
        }
      }
    },
    [period, startDate, endDate, paymentMethod, debouncedSearch, page, showToast]
  );

  useEffect(() => {
    fetchSales();
  }, [fetchSales]);

  useLiveSync(fetchSales, {
    intervalMs: 20000,
    paused: Boolean(selectedSale || cancelTarget || returnTarget),
  });

  const handleOpenSale = async (sale) => {
    try {
      const full = await salesApi.get(sale.id);
      setSelectedSale(full);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelTarget || cancellingRef.current) return;
    cancellingRef.current = true;
    setCancelling(true);
    try {
      const updated = await salesApi.cancel(cancelTarget.id, 'Cancelled from sales history');
      showToast(`Sale ${updated.receiptNumber} cancelled and stock restored.`);
      setSelectedSale(updated);
      setCancelTarget(null);
      window.dispatchEvent(new CustomEvent('booktrack:sync-needed'));
      fetchSales({ silent: true });
    } catch (err) {
      window.dispatchEvent(new CustomEvent('booktrack:sync-needed'));
      showToast(err.message, 'error');
    } finally {
      cancellingRef.current = false;
      setCancelling(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col md:flex-row md:items-center gap-3">
        <SearchBar
          value={search}
          onChange={setSearch}
          placeholder="Search by receipt #, book title, or customer..."
          className="flex-1"
        />
        <select
          value={paymentMethod}
          onChange={(e) => {
            setPaymentMethod(e.target.value);
            setPage(1);
          }}
          className="px-3.5 py-2.5 rounded-xl border border-surface-border bg-white text-xs font-semibold text-charcoal"
        >
          <option value="">All Payment Methods</option>
          <option value="CASH">Cash</option>
          <option value="UPI">UPI</option>
          <option value="CARD">Card</option>
          <option value="OTHER">Other</option>
        </select>
      </div>

      <DateRangeFilter
        period={period}
        onPeriodChange={(p) => {
          setPeriod(p);
          setPage(1);
        }}
        startDate={startDate}
        endDate={endDate}
        onStartDateChange={setStartDate}
        onEndDateChange={setEndDate}
      />

      {loading ? (
        <TableSkeleton rows={6} />
      ) : sales.length === 0 ? (
        <EmptyState
          icon={Receipt}
          title="No sales found for this filter"
          description="Try widening the date range or complete a sale from the Quick Sale counter."
        />
      ) : (
        <SalesTable
          sales={sales}
          currency={shop?.currency}
          onSelectSale={handleOpenSale}
        />
      )}

      {pagination.totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 pt-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="px-3.5 py-2 rounded-xl bg-white border border-surface-border text-xs font-semibold disabled:opacity-40"
          >
            Previous
          </button>
          <span className="text-xs font-semibold text-charcoal-muted px-2">
            Page {pagination.page} of {pagination.totalPages}
          </span>
          <button
            type="button"
            disabled={page >= pagination.totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="px-3.5 py-2 rounded-xl bg-white border border-surface-border text-xs font-semibold disabled:opacity-40"
          >
            Next
          </button>
        </div>
      )}

      <ReceiptModal
        open={Boolean(selectedSale)}
        sale={selectedSale}
        onClose={() => setSelectedSale(null)}
        onRequestCancel={(sale) => setCancelTarget(sale)}
        onRequestReturn={(sale) => setReturnTarget(sale)}
      />

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title={`Cancel Sale ${cancelTarget?.receiptNumber}?`}
        message="This will mark the sale as Cancelled, keep an audit record, and restore all sold books back into inventory."
        confirmLabel="Yes, Cancel Sale"
        loading={cancelling}
        onConfirm={handleConfirmCancel}
        onCancel={() => setCancelTarget(null)}
      />

      <ReturnItemsModal
        open={Boolean(returnTarget)}
        sale={returnTarget}
        currency={shop?.currency}
        onClose={() => setReturnTarget(null)}
        onCompleted={(updated) => {
          setSelectedSale(updated);
          fetchSales();
        }}
      />
    </div>
  );
}
