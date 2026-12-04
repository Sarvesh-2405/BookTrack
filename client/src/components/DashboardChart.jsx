import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { motion } from 'framer-motion';
import { formatCurrency } from '../utils/formatters';

export default function DashboardChart({ data, range, onRangeChange, currency = 'INR' }) {
  return (
    <div className="bg-white border border-surface-border rounded-2xl p-4 sm:p-5 shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h3 className="text-base font-bold text-charcoal">Sales Overview</h3>
          <p className="text-xs text-charcoal-muted">Revenue trend from completed stall sales</p>
        </div>
        <div className="inline-flex bg-surface rounded-xl p-1 border border-surface-border">
          {[
            { value: 'daily', label: 'Daily' },
            { value: 'weekly', label: 'Weekly' },
            { value: 'monthly', label: 'Monthly' },
          ].map((tab) => {
            const active = range === tab.value;
            return (
              <button
                key={tab.value}
                type="button"
                onClick={() => onRangeChange(tab.value)}
                className={`relative px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                  active ? 'text-white' : 'text-charcoal-muted hover:text-charcoal'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="chart-range-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-lg bg-forest-800 shadow-sm"
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="h-64 sm:h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 10, right: 10, left: -12, bottom: 0 }}>
            <defs>
              <linearGradient id="forestRevenue" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#2d6547" stopOpacity={0.28} />
                <stop offset="95%" stopColor="#2d6547" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#ecece6" vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fontSize: 11, fill: '#57645d' }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tick={{ fontSize: 11, fill: '#57645d' }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(v) => `₹${v}`}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: '#ffffff',
                borderRadius: '12px',
                border: '1px solid #e5e5df',
                boxShadow: '0 8px 24px rgba(0,0,0,0.08)',
                fontSize: '12px',
              }}
              formatter={(value, name) => [
                name === 'revenue' ? formatCurrency(value, currency) : value,
                name === 'revenue' ? 'Revenue' : 'Books Sold',
              ]}
            />
            <Area
              type="monotone"
              dataKey="revenue"
              stroke="#1d402f"
              strokeWidth={2.5}
              fill="url(#forestRevenue)"
              activeDot={{ r: 5, fill: '#f5a623', stroke: '#1d402f', strokeWidth: 2 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
