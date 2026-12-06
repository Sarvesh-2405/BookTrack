import { useCallback, useEffect, useRef, useState } from 'react';
import {
  FileSpreadsheet,
  IndianRupee,
  ShoppingBag,
  BookOpen,
  Boxes,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { reportsApi } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useLiveSync } from '../hooks/useLiveSync';
import { formatCurrency } from '../utils/formatters';
import SummaryCard from '../components/SummaryCard';
import DateRangeFilter from '../components/DateRangeFilter';
import { DashboardSkeleton } from '../components/LoadingSkeleton';

const REPORT_PERIODS = [
  { value: 'daily', label: 'Today' },
  { value: 'weekly', label: 'Last 7 Days' },
  { value: 'monthly', label: 'This Month' },
  { value: 'all', label: 'All Time' },
  { value: 'custom', label: 'Custom' },
];

export default function ReportsPage() {
  const { shop } = useAuth();
  const { showToast } = useToast();

  const [period, setPeriod] = useState('monthly');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [salesReport, setSalesReport] = useState(null);
  const [inventoryReport, setInventoryReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [exportingType, setExportingType] = useState('');
  const requestIdRef = useRef(0);

  const loadReports = useCallback(
    async ({ silent = false } = {}) => {
      const reqId = ++requestIdRef.current;
      if (!silent) {
        setLoading(true);
      }
      try {
        const [salesRes, invRes] = await Promise.all([
          reportsApi.sales({
            period,
            startDate: period === 'custom' ? startDate : undefined,
            endDate: period === 'custom' ? endDate : undefined,
          }),
          reportsApi.inventory(),
        ]);
        if (reqId !== requestIdRef.current) return;
        setSalesReport(salesRes);
        setInventoryReport(invRes);
      } catch (err) {
        if (!silent) {
          showToast(err.message || 'Failed to load reports.', 'error');
        }
      } finally {
        if (reqId === requestIdRef.current && !silent) {
          setLoading(false);
        }
      }
    },
    [period, startDate, endDate, showToast]
  );

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  useLiveSync(loadReports, { intervalMs: 25000 });

  const handleExport = async (type) => {
    setExportingType(type);
    try {
      await reportsApi.exportExcel({
        type,
        period,
        startDate: period === 'custom' ? startDate : undefined,
        endDate: period === 'custom' ? endDate : undefined,
      });
      showToast('Excel report downloaded!');
    } catch (err) {
      showToast(err.message || 'Export failed.', 'error');
    } finally {
      setExportingType('');
    }
  };

  if (loading) {
    return <DashboardSkeleton />;
  }

  const currency = shop?.currency || 'INR';
  const sum = salesReport?.summary || {};
  const invSum = inventoryReport?.summary || {};

  return (
    <div className="space-y-6">
      {/* Filter & Export Actions */}
      <div className="bg-white border border-surface-border rounded-2xl p-4 shadow-card flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <DateRangeFilter
          period={period}
          onPeriodChange={setPeriod}
          startDate={startDate}
          endDate={endDate}
          onStartDateChange={setStartDate}
          onEndDateChange={setEndDate}
          presets={REPORT_PERIODS}
        />

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={Boolean(exportingType)}
            onClick={() => handleExport('sales')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-forest-800 hover:bg-forest-900 text-white text-xs font-bold shadow-sm disabled:opacity-60 transition"
          >
            <FileSpreadsheet className="w-4 h-4 text-saffron-300" />
            {exportingType === 'sales' ? 'Exporting...' : 'Export Sales Excel'}
          </button>
          <button
            type="button"
            disabled={Boolean(exportingType)}
            onClick={() => handleExport('sales_items')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-forest-50 hover:bg-forest-100 text-forest-800 border border-forest-200 text-xs font-bold disabled:opacity-60 transition"
          >
            <FileSpreadsheet className="w-4 h-4" />
            {exportingType === 'sales_items' ? 'Exporting...' : 'Detailed Items Excel'}
          </button>
          <button
            type="button"
            disabled={Boolean(exportingType)}
            onClick={() => handleExport('inventory')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-cream-50 hover:bg-cream-100 text-charcoal border border-cream-200 text-xs font-bold disabled:opacity-60 transition"
          >
            <FileSpreadsheet className="w-4 h-4 text-forest-700" />
            {exportingType === 'inventory' ? 'Exporting...' : 'Inventory Excel'}
          </button>
        </div>
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <SummaryCard
          title="Period Revenue"
          value={formatCurrency(sum.totalRevenue || 0, currency)}
          subtitle={`${sum.totalSalesCount || 0} completed sales`}
          icon={IndianRupee}
          tone="forest"
        />
        <SummaryCard
          title="Books Sold"
          value={sum.totalBooksSold || 0}
          subtitle={`Avg order ${formatCurrency(sum.averageOrderValue || 0, currency)}`}
          icon={ShoppingBag}
          tone="saffron"
        />
        <SummaryCard
          title="Active Titles"
          value={invSum.totalTitles || 0}
          subtitle={`${invSum.totalVariants || 0} language editions`}
          icon={BookOpen}
          tone="cream"
        />
        <SummaryCard
          title="Inventory Value"
          value={formatCurrency(invSum.totalInventoryValue || 0, currency)}
          subtitle={`${invSum.totalUnits || 0} copies on shelf`}
          icon={Boxes}
          tone="forest"
        />
      </div>

      {/* Language-wise Sales Chart + Most Sold Books */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white border border-surface-border rounded-2xl p-5 shadow-card">
          <h3 className="text-base font-bold text-charcoal">Language-wise Sales</h3>
          <p className="text-xs text-charcoal-muted mb-4">
            Revenue split across book languages
          </p>

          {salesReport?.languageWiseSales?.length ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={salesReport.languageWiseSales}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#ecece6" vertical={false} />
                  <XAxis dataKey="language" tick={{ fontSize: 11, fill: '#57645d' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#57645d' }} />
                  <Tooltip
                    formatter={(val) => formatCurrency(val, currency)}
                    contentStyle={{ borderRadius: '12px', fontSize: '12px' }}
                  />
                  <Bar dataKey="revenue" fill="#1d402f" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="text-xs text-charcoal-muted py-12 text-center">
              No sales data in the selected date range.
            </p>
          )}
        </div>

        <div className="bg-white border border-surface-border rounded-2xl p-5 shadow-card">
          <h3 className="text-base font-bold text-charcoal">Most Sold Books</h3>
          <p className="text-xs text-charcoal-muted mb-4">Top performers for this period</p>

          {salesReport?.mostSoldBooks?.length ? (
            <div className="divide-y divide-surface-border">
              {salesReport.mostSoldBooks.map((b, idx) => (
                <div key={b.bookId} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-6 h-6 rounded-lg bg-cream-100 text-forest-800 text-xs font-bold flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <span className="text-sm font-semibold text-charcoal truncate">{b.title}</span>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-xs font-bold text-forest-800 block">
                      {formatCurrency(b.revenue, currency)}
                    </span>
                    <span className="text-[11px] text-charcoal-light">{b.booksSold} copies</span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-charcoal-muted py-12 text-center">
              No books sold in this period yet.
            </p>
          )}
        </div>
      </div>

      {/* Current Inventory Snapshot Table */}
      <div className="bg-white border border-surface-border rounded-2xl p-5 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h3 className="text-base font-bold text-charcoal">Current Inventory Summary</h3>
            <p className="text-xs text-charcoal-muted">
              {invSum.lowStockCount || 0} low stock · {invSum.outOfStockCount || 0} out of stock
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-cream-50 border-b border-surface-border text-[11px] font-bold uppercase tracking-wider text-charcoal-muted">
                <th className="py-3 px-3">Book Title</th>
                <th className="py-3 px-3">Language</th>
                <th className="py-3 px-3">Price</th>
                <th className="py-3 px-3">Stock</th>
                <th className="py-3 px-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-border">
              {(inventoryReport?.items || []).slice(0, 25).map((item) => (
                <tr key={item.variantId} className="hover:bg-cream-50/60">
                  <td className="py-2.5 px-3 font-semibold text-charcoal">{item.title}</td>
                  <td className="py-2.5 px-3 text-xs text-charcoal-muted">{item.language}</td>
                  <td className="py-2.5 px-3 font-medium">
                    {formatCurrency(item.sellingPrice, currency)}
                  </td>
                  <td className="py-2.5 px-3 font-bold">{item.availableStock}</td>
                  <td className="py-2.5 px-3">
                    <span
                      className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                        item.stockStatus === 'Out of Stock'
                          ? 'bg-red-50 text-red-700'
                          : item.stockStatus === 'Low Stock'
                          ? 'bg-saffron-50 text-saffron-700'
                          : 'bg-forest-50 text-forest-700'
                      }`}
                    >
                      {item.stockStatus}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
