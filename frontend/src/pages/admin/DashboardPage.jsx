import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  PackageOpen,
  Clock,
  IndianRupee,
  AlertTriangle,
  Activity,
  CalendarClock,
  ArrowRight,
  RefreshCw,
} from 'lucide-react';
import { apiFetch } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { formatCurrency, formatDate, formatDateTime } from '../../utils/format.js';
import { StatusBadge } from '../../components/StatusBadge.jsx';

export function DashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const { settings } = useAuth();
  const currency = settings?.currency_symbol || '₹';

  const loadDashboard = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch('/admin/dashboard');
      setData(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-32 rounded-2xl bg-white border border-slate-200" />
          ))}
        </div>
        <div className="h-80 rounded-2xl bg-white border border-slate-200" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="bg-rose-50 border border-rose-200 rounded-2xl p-6 text-rose-800 flex items-center justify-between">
        <div>
          <h3 className="font-bold">Failed to load dashboard data</h3>
          <p className="text-sm mt-1">{error}</p>
        </div>
        <button
          onClick={loadDashboard}
          className="px-4 py-2 rounded-xl bg-rose-600 text-white text-sm font-semibold"
        >
          Retry
        </button>
      </div>
    );
  }

  const { summary, todays_activities, recent_customers, upcoming_returns, overdue_items, recent_transactions } = data;

  const summaryCards = [
    {
      label: 'TOTAL CUSTOMERS',
      value: summary.total_customers,
      sub: 'Registered in SQL database',
      icon: Users,
      accent: 'bg-sky-50 text-sky-600 border-sky-100',
      to: '/admin/customers',
    },
    {
      label: 'ITEMS CURRENTLY BORROWED',
      value: summary.items_currently_borrowed,
      sub: `Across ${summary.active_rentals_count} active rental(s)`,
      icon: PackageOpen,
      accent: 'bg-amber-50 text-amber-600 border-amber-100',
      to: '/admin/rentals',
    },
    {
      label: 'PENDING RETURNS',
      value: summary.pending_returns,
      sub:
        summary.overdue_items_count > 0
          ? `${summary.overdue_items_count} overdue line item(s)!`
          : `${summary.pending_return_records} item line(s) pending`,
      icon: Clock,
      accent:
        summary.overdue_items_count > 0
          ? 'bg-rose-50 text-rose-600 border-rose-200'
          : 'bg-violet-50 text-violet-600 border-violet-100',
      to: '/admin/returns',
    },
    {
      label: "TODAY'S PROFIT",
      value: formatCurrency(summary.todays_profit, currency),
      sub: `${summary.todays_payment_count} received payment(s) today`,
      icon: IndianRupee,
      accent: 'bg-emerald-50 text-emerald-600 border-emerald-100',
      to: '/admin/payments',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Shop Overview</h2>
          <p className="text-sm text-slate-500">
            Real-time metrics computed directly from MySQL tables & views
          </p>
        </div>
        <button
          onClick={loadDashboard}
          className="inline-flex items-center gap-2 self-start px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh Metrics
        </button>
      </div>

      {/* 4 Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        {summaryCards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.label}
              to={card.to}
              className="bg-white rounded-2xl border border-slate-200 p-5 hover:shadow-md hover:border-slate-300 transition-all flex flex-col justify-between group"
            >
              <div className="flex items-start justify-between gap-3">
                <span className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                  {card.label}
                </span>
                <div className={`p-2.5 rounded-xl border ${card.accent}`}>
                  <Icon className="w-5 h-5" />
                </div>
              </div>
              <div className="mt-4">
                <div className="text-3xl font-extrabold text-slate-900 tabular-nums tracking-tight">
                  {card.value}
                </div>
                <div className="text-xs text-slate-500 mt-1.5 flex items-center justify-between">
                  <span className={summary.overdue_items_count > 0 && card.label === 'PENDING RETURNS' ? 'text-rose-600 font-semibold' : ''}>
                    {card.sub}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity text-slate-400" />
                </div>
              </div>
            </Link>
          );
        })}
      </div>

      {/* Overdue Alert Panel + Today's Activities */}
      <div className="grid lg:grid-cols-12 gap-6">
        {/* Overdue Rental Items */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-rose-50/40">
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="w-5 h-5 text-rose-600" />
              <div>
                <h3 className="font-bold text-slate-900">Overdue Rental Items</h3>
                <p className="text-xs text-slate-500">Items past expected return date & not submitted</p>
              </div>
            </div>
            <Link
              to="/admin/returns?status=OVERDUE"
              className="text-xs font-semibold text-rose-600 hover:text-rose-700"
            >
              Manage Returns →
            </Link>
          </div>

          {overdue_items.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No overdue items right now. All active rentals are within due dates.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {overdue_items.map((item) => (
                <div
                  key={item.rental_item_id}
                  className="px-6 py-3.5 bg-rose-50/30 hover:bg-rose-50/70 transition-colors flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-900 text-sm">
                        {item.quantity}× {item.item_name}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[11px] font-bold">
                        {item.current_overdue_days} day(s) late
                      </span>
                    </div>
                    <div className="text-xs text-slate-600 mt-0.5">
                      <Link
                        to={`/admin/customers/${item.customer_id}`}
                        className="font-medium hover:underline text-slate-800"
                      >
                        {item.customer_name}
                      </Link>{' '}
                      (<span className="font-mono">{item.customer_code}</span>) • Due{' '}
                      {formatDate(item.expected_return_date)}
                    </div>
                  </div>
                  <Link
                    to="/admin/returns"
                    className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition-colors"
                  >
                    Process Return
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Today's Rental Activities */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-2.5">
            <Activity className="w-5 h-5 text-amber-500" />
            <div>
              <h3 className="font-bold text-slate-900">Today's Rental Activities</h3>
              <p className="text-xs text-slate-500">Rentals, returns, and payments logged today</p>
            </div>
          </div>

          {todays_activities.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No rentals, returns, or payments recorded today yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-96 overflow-y-auto">
              {todays_activities.map((act) => (
                <div key={act.id} className="px-6 py-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 truncate">{act.title}</div>
                    <div className="text-xs text-slate-500 truncate mt-0.5">
                      {act.subtitle} • {formatDateTime(act.activity_time)}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    {Number(act.amount) > 0 && (
                      <div className="text-sm font-bold text-slate-900 tabular-nums">
                        {formatCurrency(act.amount, currency)}
                      </div>
                    )}
                    <StatusBadge status={act.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Upcoming Returns & Recently Registered Customers */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <CalendarClock className="w-5 h-5 text-sky-500" />
              <h3 className="font-bold text-slate-900">Upcoming Return Dates</h3>
            </div>
            <Link to="/admin/returns" className="text-xs font-semibold text-slate-600 hover:text-slate-900">
              View All →
            </Link>
          </div>
          {upcoming_returns.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No upcoming returns scheduled.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="px-5 py-3">Customer</th>
                    <th className="px-5 py-3">Equipment</th>
                    <th className="px-5 py-3">Due Date</th>
                    <th className="px-5 py-3 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {upcoming_returns.map((u) => (
                    <tr key={u.rental_item_id} className="hover:bg-slate-50/60">
                      <td className="px-5 py-3">
                        <Link
                          to={`/admin/customers/${u.customer_id}`}
                          className="font-medium text-slate-900 hover:text-amber-600"
                        >
                          {u.customer_name}
                        </Link>
                        <div className="text-[11px] font-mono text-slate-400">{u.customer_code}</div>
                      </td>
                      <td className="px-5 py-3 text-slate-700">
                        {u.quantity}× {u.item_name}
                      </td>
                      <td className="px-5 py-3">
                        <div className="text-slate-800 font-medium">{formatDate(u.expected_return_date)}</div>
                        <div className="text-[11px] text-sky-600 font-medium">
                          {u.days_remaining === 0 ? 'Due Today' : `In ${u.days_remaining} day(s)`}
                        </div>
                      </td>
                      <td className="px-5 py-3 text-right font-semibold tabular-nums">
                        {formatCurrency(u.line_total, currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Recently Registered Customers */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Users className="w-5 h-5 text-emerald-500" />
              <h3 className="font-bold text-slate-900">Recently Registered Customers</h3>
            </div>
            <Link to="/admin/customers" className="text-xs font-semibold text-slate-600 hover:text-slate-900">
              All Customers →
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {recent_customers.map((c) => (
              <Link
                key={c.id}
                to={`/admin/customers/${c.id}`}
                className="px-6 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={c.profile_photo || '/assets/avatars/avatar-default.svg'}
                    alt={c.full_name}
                    className="w-10 h-10 rounded-full object-cover border border-slate-200 shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="font-semibold text-sm text-slate-900 truncate">{c.full_name}</div>
                    <div className="text-xs text-slate-500 truncate">
                      <span className="font-mono text-amber-700 font-medium">{c.customer_code}</span> •{' '}
                      {formatDate(c.registration_date)}
                    </div>
                  </div>
                </div>
                <span className="text-xs font-medium text-slate-500 shrink-0 tabular-nums">
                  {c.total_rentals} rental(s)
                </span>
              </Link>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Transactions */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="font-bold text-slate-900">Recent Rental Transactions</h3>
          <Link to="/admin/rentals" className="text-xs font-semibold text-slate-600 hover:text-slate-900">
            View All Rentals →
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-6 py-3">Rental ID</th>
                <th className="px-6 py-3">Customer</th>
                <th className="px-6 py-3">Borrow Date</th>
                <th className="px-6 py-3">Expected Return</th>
                <th className="px-6 py-3 text-right">Total</th>
                <th className="px-6 py-3 text-right">Paid</th>
                <th className="px-6 py-3">Rental Status</th>
                <th className="px-6 py-3">Payment</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {recent_transactions.map((t) => (
                <tr key={t.rental_id} className="hover:bg-slate-50/70">
                  <td className="px-6 py-3.5 font-mono text-xs font-bold text-slate-800">
                    {t.rental_code}
                  </td>
                  <td className="px-6 py-3.5">
                    <Link
                      to={`/admin/customers/${t.customer_id}`}
                      className="font-medium text-slate-900 hover:text-amber-600"
                    >
                      {t.customer_name}
                    </Link>
                    <div className="text-[11px] font-mono text-slate-400">{t.customer_code}</div>
                  </td>
                  <td className="px-6 py-3.5 text-slate-600">{formatDate(t.borrow_date)}</td>
                  <td className="px-6 py-3.5 text-slate-600">{formatDate(t.expected_return_date)}</td>
                  <td className="px-6 py-3.5 text-right font-semibold tabular-nums">
                    {formatCurrency(t.total_amount, currency)}
                  </td>
                  <td className="px-6 py-3.5 text-right text-emerald-600 font-semibold tabular-nums">
                    {formatCurrency(t.amount_paid, currency)}
                  </td>
                  <td className="px-6 py-3.5">
                    <StatusBadge status={t.rental_status} />
                  </td>
                  <td className="px-6 py-3.5">
                    <StatusBadge status={t.payment_status} />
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
