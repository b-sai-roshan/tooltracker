import { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import {
  IndianRupee,
  TrendingUp,
  Calendar,
  ShoppingBag,
  Clock,
  AlertTriangle,
} from 'lucide-react';
import { apiFetch } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { formatCurrency } from '../../utils/format.js';

const CHART_COLORS = ['#f59e0b', '#0ea5e9', '#10b981', '#8b5cf6', '#f43f5e', '#64748b'];

export function AnalyticsPage() {
  const [data, setData] = useState(null);
  const [revenueRange, setRevenueRange] = useState('daily'); // 'daily' | 'monthly'
  const [loading, setLoading] = useState(true);

  const { settings } = useAuth();
  const { showToast } = useToast();
  const currency = settings?.currency_symbol || '₹';

  useEffect(() => {
    apiFetch('/admin/analytics')
      .then((res) => setData(res))
      .catch((err) => showToast(err.message, 'error'))
      .finally(() => setLoading(false));
  }, [showToast]);

  if (loading || !data) {
    return <div className="p-8 text-sm text-slate-500">Loading SQL profit & analytics...</div>;
  }

  const {
    kpis,
    daily_revenue,
    monthly_revenue,
    most_rented_equipment,
    most_profitable_equipment,
    category_breakdown,
    payment_status_breakdown,
    return_timing_breakdown,
  } = data;

  const kpiCards = [
    {
      label: "Today's Revenue Received",
      value: formatCurrency(kpis.todays_revenue, currency),
      icon: IndianRupee,
      tone: 'text-emerald-600 bg-emerald-50 border-emerald-200',
    },
    {
      label: 'Revenue This Month',
      value: formatCurrency(kpis.month_revenue, currency),
      icon: Calendar,
      tone: 'text-sky-600 bg-sky-50 border-sky-200',
    },
    {
      label: 'Revenue This Year',
      value: formatCurrency(kpis.year_revenue, currency),
      icon: TrendingUp,
      tone: 'text-amber-600 bg-amber-50 border-amber-200',
    },
    {
      label: 'Rentals Today',
      value: kpis.rentals_today,
      icon: ShoppingBag,
      tone: 'text-violet-600 bg-violet-50 border-violet-200',
    },
    {
      label: 'Pending Payments',
      value: formatCurrency(kpis.pending_payments, currency),
      sub: `${kpis.unpaid_rental_count} unpaid/partial rental(s)`,
      icon: Clock,
      tone: 'text-orange-600 bg-orange-50 border-orange-200',
    },
    {
      label: 'Overdue Rentals',
      value: kpis.overdue_rentals_count,
      sub: `${kpis.overdue_units} unit(s) overdue`,
      icon: AlertTriangle,
      tone: 'text-rose-600 bg-rose-50 border-rose-200',
    },
  ];

  const activeCategoryBreakdown = category_breakdown.filter((c) => Number(c.gross_revenue) > 0);

  const revenueSeries =
    revenueRange === 'daily'
      ? daily_revenue.map((d) => ({ label: d.date.slice(5), revenue: Number(d.revenue) }))
      : monthly_revenue.map((m) => ({ label: m.month_label, revenue: Number(m.revenue) }));

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Profit & Analytics</h2>
        <p className="text-sm text-slate-500">
          Live revenue, equipment demand, and collection metrics calculated directly from SQL records
        </p>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="bg-white rounded-2xl border border-slate-200 p-5 flex items-start justify-between">
              <div>
                <div className="text-xs font-bold uppercase text-slate-500">{card.label}</div>
                <div className="text-2xl font-extrabold text-slate-900 tabular-nums mt-2">
                  {card.value}
                </div>
                {card.sub && <div className="text-xs text-slate-500 mt-1">{card.sub}</div>}
              </div>
              <div className={`p-2.5 rounded-xl border ${card.tone}`}>
                <Icon className="w-5 h-5" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Charts Row 1 */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="font-bold text-slate-900">Received Rental Revenue Trend</h3>
              <p className="text-xs text-slate-500">Actual payments collected (excludes unpaid dues)</p>
            </div>
            <div className="flex gap-1.5 bg-slate-100 p-1 rounded-xl">
              <button
                onClick={() => setRevenueRange('daily')}
                className={`px-3 py-1 rounded-lg text-xs font-semibold ${
                  revenueRange === 'daily' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                Last 30 Days
              </button>
              <button
                onClick={() => setRevenueRange('monthly')}
                className={`px-3 py-1 rounded-lg text-xs font-semibold ${
                  revenueRange === 'monthly' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                Monthly
              </button>
            </div>
          </div>

          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={revenueSeries}>
                <defs>
                  <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#f59e0b" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 12, fill: '#64748b' }} />
                <Tooltip formatter={(v) => [formatCurrency(v, currency), 'Received']} />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  stroke="#d97706"
                  strokeWidth={2.5}
                  fill="url(#revGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6">
          <h3 className="font-bold text-slate-900">Revenue by Hardware Category</h3>
          <p className="text-xs text-slate-500 mb-4">Gross rental billing across categories</p>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={activeCategoryBreakdown}
                  dataKey="gross_revenue"
                  nameKey="category_name"
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={90}
                  paddingAngle={3}
                  label={({ category_name }) => category_name.split(' ')[0]}
                >
                  {activeCategoryBreakdown.map((entry, idx) => (
                    <Cell key={entry.id} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(v) => formatCurrency(v, currency)} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Charts Row 2: Most Frequently Rented & Most Profitable */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-6">
          <h3 className="font-bold text-slate-900">Most Frequently Rented Equipment</h3>
          <p className="text-xs text-slate-500 mb-4">Total units borrowed per equipment model</p>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={most_rented_equipment} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis type="number" tick={{ fontSize: 12, fill: '#64748b' }} />
                <YAxis
                  dataKey="name"
                  type="category"
                  width={130}
                  tick={{ fontSize: 11, fill: '#334155' }}
                />
                <Tooltip />
                <Bar dataKey="total_units_rented" name="Units Rented" fill="#0ea5e9" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-6">
          <h3 className="font-bold text-slate-900">Most Profitable Equipment</h3>
          <p className="text-xs text-slate-500 mb-4">Gross billed & collected revenue per equipment</p>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={most_profitable_equipment} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis type="number" tick={{ fontSize: 12, fill: '#64748b' }} />
                <YAxis
                  dataKey="name"
                  type="category"
                  width={130}
                  tick={{ fontSize: 11, fill: '#334155' }}
                />
                <Tooltip formatter={(v) => formatCurrency(v, currency)} />
                <Bar dataKey="gross_billed_revenue" name="Billed Revenue" fill="#f59e0b" radius={[0, 6, 6, 0]} />
                <Bar dataKey="realized_revenue" name="Collected Revenue" fill="#10b981" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Breakdown Summaries */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-6">
          <h3 className="font-bold text-slate-900 mb-4">Payment Status Breakdown</h3>
          <div className="space-y-3">
            {payment_status_breakdown.map((p) => (
              <div key={p.payment_status} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                <div>
                  <div className="font-bold text-sm text-slate-900">{p.payment_status}</div>
                  <div className="text-xs text-slate-500">{p.rental_count} rental transaction(s)</div>
                </div>
                <div className="text-right tabular-nums">
                  <div className="font-bold text-slate-900">{formatCurrency(p.total_amount, currency)}</div>
                  <div className="text-xs text-emerald-600">
                    Paid: {formatCurrency(p.amount_paid, currency)}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-6">
          <h3 className="font-bold text-slate-900 mb-4">Return Punctuality Breakdown</h3>
          <div className="space-y-3">
            {return_timing_breakdown.length === 0 ? (
              <div className="text-sm text-slate-500">No returns processed yet.</div>
            ) : (
              return_timing_breakdown.map((r) => (
                <div key={r.return_timing} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                  <div>
                    <div className="font-bold text-sm text-slate-900">{r.return_timing.replace('_', ' ')}</div>
                    <div className="text-xs text-slate-500">{r.return_count} returned item(s)</div>
                  </div>
                  <div className="text-right tabular-nums">
                    <div className="font-bold text-slate-900">
                      {formatCurrency(r.total_late_fees, currency)}
                    </div>
                    <div className="text-xs text-slate-500">Late fees billed</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
