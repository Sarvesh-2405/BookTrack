import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  Boxes,
  AlertTriangle,
  ShoppingBag,
  IndianRupee,
  CalendarDays,
  Plus,
  ArrowRight,
  TrendingUp,
  CheckCircle2,
  Circle,
  X,
} from 'lucide-react';
import { dashboardApi } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useLiveSync } from '../hooks/useLiveSync';
import { formatCurrency, formatDateTime, getBookCoverUrl } from '../utils/formatters';
import SummaryCard from '../components/SummaryCard';
import DashboardChart from '../components/DashboardChart';
import { DashboardSkeleton } from '../components/LoadingSkeleton';
import BookCoverPlaceholder from '../components/BookCoverPlaceholder';
import QuickStockModal from '../components/QuickStockModal';

export default function DashboardPage() {
  const { shop } = useAuth();
  const { showToast } = useToast();

  const [summary, setSummary] = useState(null);
  const [chartData, setChartData] = useState([]);
  const [chartRange, setChartRange] = useState('daily');
  const [loading, setLoading] = useState(true);
  const [stockModalData, setStockModalData] = useState(null);
  const requestIdRef = useRef(0);
  const [guideDismissed, setGuideDismissed] = useState(() => {
    try {
      return localStorage.getItem('booktrack_guide_dismissed') === '1';
    } catch {
      return false;
    }
  });

  const loadDashboard = useCallback(
    async ({ silent = false } = {}) => {
      const reqId = ++requestIdRef.current;
      try {
        const [sumRes, chartRes] = await Promise.all([
          dashboardApi.summary(),
          dashboardApi.salesChart(chartRange),
        ]);
        if (reqId !== requestIdRef.current) return;
        setSummary(sumRes);
        setChartData(chartRes);
      } catch (err) {
        if (!silent) {
          showToast(err.message || 'Failed to load dashboard.', 'error');
        }
      } finally {
        if (reqId === requestIdRef.current) {
          setLoading(false);
        }
      }
    },
    [chartRange, showToast]
  );

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  useLiveSync(loadDashboard, {
    intervalMs: 20000,
    paused: Boolean(stockModalData),
  });

  const handleRangeChange = async (nextRange) => {
    setChartRange(nextRange);
    try {
      const data = await dashboardApi.salesChart(nextRange);
      setChartData(data);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  if (loading) {
    return <DashboardSkeleton />;
  }

  const cards = summary?.cards || {};
  const closing = summary?.dailyClosingSummary || {};
  const currency = shop?.currency || 'INR';

  const hasBooks = (cards.totalBooks ?? 0) > 0;
  const hasSales = (summary?.recentSales?.length ?? 0) > 0;
  const showQuickStart = !guideDismissed && (!hasBooks || !hasSales);

  const handleDismissGuide = () => {
    setGuideDismissed(true);
    try {
      localStorage.setItem('booktrack_guide_dismissed', '1');
    } catch {
      // Ignore storage error
    }
  };

  return (
    <div className="space-y-6">
      {/* Welcome & Quick Action Banner */}
      <div className="bg-forest-900 text-white rounded-3xl p-5 sm:p-6 shadow-card flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <span className="inline-block px-2.5 py-0.5 rounded-full bg-saffron-400/20 text-saffron-300 text-[11px] font-bold uppercase tracking-wider">
            {shop?.shopName}
          </span>
          <h2 className="font-display text-xl sm:text-2xl font-bold mt-2">
            Today at your book stall
          </h2>
          <p className="text-xs sm:text-sm text-forest-100 mt-1">
            {closing.totalSales || 0} completed sales today · {closing.totalBooksSold || 0} books
            sold · {formatCurrency(closing.totalRevenue || 0, currency)} revenue
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link
            to="/quick-sale"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-saffron-400 hover:bg-saffron-300 text-forest-950 font-bold text-sm shadow-sm transition"
          >
            <ShoppingBag className="w-4 h-4" />
            New Sale
          </Link>
          <Link
            to="/books?action=add"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-sm border border-white/15 transition"
          >
            <Plus className="w-4 h-4" />
            Add Book
          </Link>
        </div>
      </div>

      {/* First-time Seller Getting Started Card */}
      {showQuickStart && (
        <div className="bg-cream-50 border border-saffron-200 rounded-2xl p-4 sm:p-5 shadow-card animate-fade-up">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-sm sm:text-base font-bold text-forest-900">
                Quick Start Guide (3 Easy Steps)
              </h3>
              <p className="text-xs text-charcoal-muted mt-0.5">
                Set up your stall in under a minute
              </p>
            </div>
            <button
              type="button"
              onClick={handleDismissGuide}
              className="p-1 rounded-lg text-charcoal-light hover:bg-cream-200"
              aria-label="Dismiss guide"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="mt-3.5 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <Link
              to="/books?action=add"
              className={`p-3 rounded-xl border flex items-center gap-3 transition ${
                hasBooks
                  ? 'bg-forest-50/70 border-forest-200'
                  : 'bg-white border-surface-border hover:border-forest-500'
              }`}
            >
              {hasBooks ? (
                <CheckCircle2 className="w-5 h-5 text-forest-700 shrink-0" />
              ) : (
                <Circle className="w-5 h-5 text-saffron-500 shrink-0" />
              )}
              <div className="min-w-0">
                <p className="text-xs font-bold text-charcoal">1. Add your first book</p>
                <p className="text-[11px] text-charcoal-muted truncate">
                  {hasBooks ? 'Done! Books added' : 'Title, language, price & stock'}
                </p>
              </div>
            </Link>

            <Link
              to="/quick-sale"
              className={`p-3 rounded-xl border flex items-center gap-3 transition ${
                hasSales
                  ? 'bg-forest-50/70 border-forest-200'
                  : 'bg-white border-surface-border hover:border-forest-500'
              }`}
            >
              {hasSales ? (
                <CheckCircle2 className="w-5 h-5 text-forest-700 shrink-0" />
              ) : (
                <Circle className="w-5 h-5 text-saffron-500 shrink-0" />
              )}
              <div className="min-w-0">
                <p className="text-xs font-bold text-charcoal">2. Record your first sale</p>
                <p className="text-[11px] text-charcoal-muted truncate">
                  {hasSales ? 'Done! Sale recorded' : 'Tap + Add or use Voice Sale'}
                </p>
              </div>
            </Link>

            <Link
              to="/reports"
              className="p-3 rounded-xl border bg-white border-surface-border hover:border-forest-500 flex items-center gap-3 transition"
            >
              <ArrowRight className="w-5 h-5 text-forest-700 shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-bold text-charcoal">3. Export Excel reports</p>
                <p className="text-[11px] text-charcoal-muted truncate">
                  Download sales &amp; stock sheets
                </p>
              </div>
            </Link>
          </div>
        </div>
      )}

      {/* 6 Mandatory Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3 sm:gap-4">
        <SummaryCard
          title="Total Books"
          value={cards.totalBooks ?? 0}
          subtitle={`${cards.totalVariants ?? 0} language variants`}
          icon={BookOpen}
          tone="forest"
        />
        <SummaryCard
          title="Available Stock"
          value={cards.availableStock ?? 0}
          subtitle="Total copies on shelf"
          icon={Boxes}
          tone="cream"
        />
        <SummaryCard
          title="Out of Stock"
          value={cards.outOfStockBooks ?? 0}
          subtitle="Variants needing restock"
          icon={AlertTriangle}
          tone={cards.outOfStockBooks > 0 ? 'danger' : 'forest'}
        />
        <SummaryCard
          title="Books Sold Today"
          value={cards.booksSoldToday ?? 0}
          subtitle="Net copies sold today"
          icon={ShoppingBag}
          tone="saffron"
        />
        <SummaryCard
          title="Today's Revenue"
          value={formatCurrency(cards.todayRevenue ?? 0, currency)}
          subtitle="Completed stall sales"
          icon={IndianRupee}
          tone="forest"
        />
        <SummaryCard
          title="This Month"
          value={formatCurrency(cards.monthRevenue ?? 0, currency)}
          subtitle="Month-to-date revenue"
          icon={CalendarDays}
          tone="saffron"
        />
      </div>

      {/* Sales Chart + Daily Closing Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2">
          <DashboardChart
            data={chartData}
            range={chartRange}
            onRangeChange={handleRangeChange}
            currency={currency}
          />
        </div>

        <div className="bg-white border border-surface-border rounded-2xl p-5 shadow-card flex flex-col justify-between">
          <div>
            <h3 className="text-base font-bold text-charcoal">Daily Closing Summary</h3>
            <p className="text-xs text-charcoal-muted mt-0.5">
              Payment mode breakdown for today
            </p>

            <div className="mt-4 space-y-2.5 text-sm">
              <div className="flex justify-between items-center p-3 rounded-xl bg-cream-50 border border-cream-200">
                <span className="text-charcoal-muted font-medium">Cash Sales</span>
                <span className="font-bold text-charcoal">
                  {formatCurrency(closing.cashSales || 0, currency)}
                </span>
              </div>
              <div className="flex justify-between items-center p-3 rounded-xl bg-cream-50 border border-cream-200">
                <span className="text-charcoal-muted font-medium">UPI Sales</span>
                <span className="font-bold text-charcoal">
                  {formatCurrency(closing.upiSales || 0, currency)}
                </span>
              </div>
              <div className="flex justify-between items-center p-3 rounded-xl bg-cream-50 border border-cream-200">
                <span className="text-charcoal-muted font-medium">Card & Other</span>
                <span className="font-bold text-charcoal">
                  {formatCurrency((closing.cardSales || 0) + (closing.otherSales || 0), currency)}
                </span>
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3.5 border-t border-surface-border flex items-center justify-between">
            <div>
              <span className="text-xs text-charcoal-muted">Today Total</span>
              <p className="text-lg font-extrabold text-forest-800">
                {formatCurrency(closing.totalRevenue || 0, currency)}
              </p>
            </div>
            <Link
              to="/reports"
              className="inline-flex items-center gap-1 text-xs font-bold text-forest-800 hover:underline"
            >
              Full Reports
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </div>

      {/* Recent Sales, Top Selling Books, Low Stock Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Recent Sales */}
        <div className="bg-white border border-surface-border rounded-2xl p-5 shadow-card">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold text-charcoal">Recent Sales</h3>
            <Link to="/sales" className="text-xs font-bold text-forest-700 hover:underline">
              View All
            </Link>
          </div>

          {summary?.recentSales?.length ? (
            <div className="divide-y divide-surface-border">
              {summary.recentSales.map((sale) => (
                <div key={sale.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-charcoal truncate">
                      {sale.primaryBookTitle}
                      {sale.extraItemsCount > 0 && (
                        <span className="text-xs text-charcoal-light">
                          {' '}
                          +{sale.extraItemsCount}
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-charcoal-light truncate">
                      {sale.primaryLanguage} · {sale.quantitySold} qty ·{' '}
                      {formatDateTime(sale.createdAt)}
                    </p>
                  </div>
                  <span className="text-sm font-bold text-forest-800 whitespace-nowrap">
                    {formatCurrency(sale.totalAmount, currency)}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-charcoal-muted py-8 text-center">
              No completed sales yet today.
            </p>
          )}
        </div>

        {/* Top Selling Books */}
        <div className="bg-white border border-surface-border rounded-2xl p-5 shadow-card">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold text-charcoal flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-saffron-500" />
              Top Selling Books
            </h3>
          </div>

          {summary?.topSellingBooks?.length ? (
            <div className="space-y-3">
              {summary.topSellingBooks.map((item) => {
                const coverUrl = getBookCoverUrl(item.coverImage);
                return (
                  <div key={item.bookId} className="flex items-center gap-3">
                    <div className="w-10 h-14 rounded-lg overflow-hidden bg-cream-50 border border-cream-200 shrink-0">
                      {coverUrl ? (
                        <img
                          src={coverUrl}
                          alt={item.title}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <BookCoverPlaceholder title={item.title} />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-charcoal truncate">{item.title}</p>
                      <p className="text-xs text-charcoal-muted">
                        {item.quantitySold} copies sold
                      </p>
                    </div>
                    <span className="text-xs font-bold text-forest-800">
                      {formatCurrency(item.revenue, currency)}
                    </span>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-charcoal-muted py-8 text-center">
              Top sellers will appear once sales are recorded.
            </p>
          )}
        </div>

        {/* Low Stock Alerts */}
        <div className="bg-white border border-surface-border rounded-2xl p-5 shadow-card">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold text-charcoal flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-saffron-500" />
              Low Stock Alerts
            </h3>
            {summary?.totalLowStockCount > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-saffron-100 text-saffron-700 text-xs font-bold">
                {summary.totalLowStockCount}
              </span>
            )}
          </div>

          {summary?.lowStockAlerts?.length ? (
            <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
              {summary.lowStockAlerts.map((alert) => (
                <div
                  key={alert.variantId}
                  className="p-2.5 rounded-xl bg-cream-50 border border-cream-200 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-charcoal truncate">{alert.title}</p>
                    <p className="text-[11px] text-charcoal-muted">
                      {alert.language} ·{' '}
                      <span
                        className={
                          alert.stockQuantity === 0
                            ? 'text-red-600 font-bold'
                            : 'text-saffron-700 font-bold'
                        }
                      >
                        {alert.stockQuantity === 0
                          ? 'Out of stock'
                          : `${alert.stockQuantity} left`}
                      </span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setStockModalData({
                        book: { id: alert.bookId, title: alert.title },
                        variant: {
                          id: alert.variantId,
                          language: alert.language,
                          stockQuantity: alert.stockQuantity,
                        },
                      })
                    }
                    className="px-2.5 py-1 rounded-lg bg-forest-800 text-white text-[11px] font-bold hover:bg-forest-900 shrink-0"
                  >
                    Restock
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-charcoal-muted py-8 text-center">
              All books are well-stocked above threshold.
            </p>
          )}
        </div>
      </div>

      <QuickStockModal
        open={Boolean(stockModalData)}
        book={stockModalData?.book}
        variant={stockModalData?.variant}
        onClose={() => setStockModalData(null)}
        onUpdated={loadDashboard}
      />
    </div>
  );
}
