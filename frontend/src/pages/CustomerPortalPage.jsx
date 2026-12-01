import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Hammer,
  LogOut,
  Mail,
  Phone,
  MapPin,
  Calendar,
  Package,
  CreditCard,
  Clock,
  AlertTriangle,
} from 'lucide-react';
import { apiFetch } from '../api/client.js';
import { formatCurrency, formatDate } from '../utils/format.js';
import { StatusBadge } from '../components/StatusBadge.jsx';

export function CustomerPortalPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    const code = sessionStorage.getItem('tooltrack_customer_code');
    if (!code) {
      navigate('/');
      return;
    }

    apiFetch(`/public/customers/portal/${encodeURIComponent(code)}`)
      .then((res) => setData(res))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [navigate]);

  const handleSignOut = () => {
    sessionStorage.removeItem('tooltrack_customer_code');
    navigate('/');
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="text-sm font-medium text-slate-500">Loading your customer account...</div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
        <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 p-6 text-center space-y-4">
          <AlertTriangle className="w-10 h-10 text-rose-500 mx-auto" />
          <h2 className="text-lg font-bold text-slate-900">Unable to Load Customer Portal</h2>
          <p className="text-sm text-slate-600">{error || 'Customer ID not found.'}</p>
          <Link
            to="/"
            className="inline-flex px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-semibold"
          >
            Back to Home
          </Link>
        </div>
      </div>
    );
  }

  const { customer, currentlyBorrowedItems, rentals, payments } = data;

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-slate-950 text-white border-b border-slate-800">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center">
              <Hammer className="w-5 h-5" />
            </div>
            <div>
              <div className="font-extrabold tracking-tight text-base leading-none">TOOLTRACK</div>
              <div className="text-[11px] text-slate-400 mt-0.5">Customer Portal</div>
            </div>
          </Link>

          <button
            onClick={handleSignOut}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        {/* Customer Identity Card */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-start sm:items-center gap-4">
            <img
              src={customer.profile_photo || '/assets/avatars/avatar-default.svg'}
              alt={customer.full_name}
              className="w-20 h-20 rounded-2xl object-cover border border-slate-200 bg-slate-100 shrink-0"
            />
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-2xl font-bold text-slate-900">{customer.full_name}</h1>
                <span className="px-3 py-1 rounded-full bg-amber-100 text-amber-800 font-mono text-xs font-bold">
                  {customer.customer_code}
                </span>
              </div>
              <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-slate-400" />
                  {customer.email}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-slate-400" />
                  {customer.phone}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                  Registered {formatDate(customer.registration_date)}
                </span>
              </div>
              <div className="flex items-start gap-1.5 text-xs text-slate-500">
                <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                <span>{customer.address}</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-2 gap-3 shrink-0">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-[11px] text-slate-500 font-medium">Borrowed Now</div>
              <div className="text-xl font-bold text-slate-900 tabular-nums mt-0.5">
                {customer.currently_borrowed_qty} units
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-[11px] text-slate-500 font-medium">Pending Balance</div>
              <div className="text-xl font-bold text-rose-600 tabular-nums mt-0.5">
                {formatCurrency(customer.pending_payments)}
              </div>
            </div>
          </div>
        </div>

        {/* Currently Borrowed Items */}
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Package className="w-5 h-5 text-amber-500" />
              <h2 className="font-bold text-slate-900">Currently Borrowed Equipment</h2>
            </div>
            <span className="text-xs font-medium text-slate-500">
              {currentlyBorrowedItems.length} active line(s)
            </span>
          </div>

          {currentlyBorrowedItems.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              You have no equipment currently checked out.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="px-6 py-3">Rental ID</th>
                    <th className="px-6 py-3">Equipment</th>
                    <th className="px-6 py-3">Qty</th>
                    <th className="px-6 py-3">Borrowed</th>
                    <th className="px-6 py-3">Expected Return</th>
                    <th className="px-6 py-3 text-right">Amount</th>
                    <th className="px-6 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {currentlyBorrowedItems.map((item) => (
                    <tr
                      key={item.rental_item_id}
                      className={item.is_overdue ? 'bg-rose-50/70' : ''}
                    >
                      <td className="px-6 py-3.5 font-mono text-xs font-semibold text-slate-700">
                        {item.rental_code}
                      </td>
                      <td className="px-6 py-3.5 font-medium text-slate-900">{item.item_name}</td>
                      <td className="px-6 py-3.5 tabular-nums">{item.quantity}</td>
                      <td className="px-6 py-3.5 text-slate-600">{formatDate(item.borrow_date)}</td>
                      <td className="px-6 py-3.5 text-slate-600">
                        {formatDate(item.expected_return_date)}
                        {item.is_overdue === 1 && (
                          <span className="ml-2 text-xs font-semibold text-rose-600">
                            ({item.current_overdue_days}d overdue)
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-3.5 text-right font-semibold tabular-nums">
                        {formatCurrency(item.line_total)}
                      </td>
                      <td className="px-6 py-3.5">
                        {item.is_overdue === 1 ? (
                          <StatusBadge status="OVERDUE" />
                        ) : (
                          <StatusBadge status="NOT SUBMITTED" />
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Rental & Payment History */}
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-2">
              <Clock className="w-5 h-5 text-sky-500" />
              <h2 className="font-bold text-slate-900">Your Rental Transactions</h2>
            </div>
            {rentals.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">No rentals recorded yet.</div>
            ) : (
              <div className="divide-y divide-slate-100">
                {rentals.map((r) => (
                  <div key={r.rental_id} className="px-6 py-4 flex items-center justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-slate-800">{r.rental_code}</span>
                        <StatusBadge status={r.rental_status} />
                      </div>
                      <div className="text-xs text-slate-500 mt-1">
                        {formatDate(r.borrow_date)} → {formatDate(r.expected_return_date)} ({r.rental_days} days)
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold text-slate-900 tabular-nums">
                        {formatCurrency(r.total_amount)}
                      </div>
                      <div className="mt-1">
                        <StatusBadge status={r.payment_status} />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-emerald-500" />
              <h2 className="font-bold text-slate-900">Your Payment History</h2>
            </div>
            {payments.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">No payments recorded yet.</div>
            ) : (
              <div className="divide-y divide-slate-100">
                {payments.map((p) => (
                  <div key={p.id} className="px-6 py-4 flex items-center justify-between gap-4">
                    <div>
                      <div className="font-mono text-xs font-bold text-slate-800">{p.payment_code}</div>
                      <div className="text-xs text-slate-500 mt-1">
                        {p.rental_code} • {formatDate(p.payment_date)} • {p.payment_method}
                      </div>
                    </div>
                    <div className="font-bold text-emerald-600 tabular-nums">
                      +{formatCurrency(p.amount_paid)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
