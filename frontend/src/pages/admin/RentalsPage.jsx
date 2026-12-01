import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Eye, Printer, PlusCircle } from 'lucide-react';
import { apiFetch } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { formatCurrency, formatDate } from '../../utils/format.js';
import { StatusBadge } from '../../components/StatusBadge.jsx';
import { Modal } from '../../components/Modal.jsx';

export function RentalsPage() {
  const [rentals, setRentals] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);

  const [selectedRental, setSelectedRental] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const { settings } = useAuth();
  const { showToast } = useToast();
  const currency = settings?.currency_symbol || '₹';

  const loadRentals = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (statusFilter !== 'ALL') params.set('status', statusFilter);
      const res = await apiFetch(`/admin/rentals?${params.toString()}`);
      setRentals(res.rentals);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, showToast]);

  useEffect(() => {
    const t = setTimeout(loadRentals, 200);
    return () => clearTimeout(t);
  }, [loadRentals]);

  const openDetail = async (rentalId) => {
    setLoadingDetail(true);
    setSelectedRental({ loading: true });
    try {
      const res = await apiFetch(`/admin/rentals/${rentalId}`);
      setSelectedRental(res.rental);
    } catch (err) {
      showToast(err.message, 'error');
      setSelectedRental(null);
    } finally {
      setLoadingDetail(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Rental Transactions</h2>
          <p className="text-sm text-slate-500">
            Track active equipment checkouts, partial returns, and historical booking snapshots
          </p>
        </div>
        <Link
          to="/admin/rentals/new"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-sm font-bold self-start"
        >
          <PlusCircle className="w-4 h-4" />
          New Rental
        </Link>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col md:flex-row gap-3 justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by rental ID, customer ID, name, or phone..."
            className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200 text-sm"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {[
            { key: 'ALL', label: 'All' },
            { key: 'ACTIVE', label: 'Active' },
            { key: 'PARTIAL_RETURN', label: 'Partial Return' },
            { key: 'OVERDUE', label: 'Overdue' },
            { key: 'COMPLETED', label: 'Completed' },
          ].map((tab) => (
            <button
              key={tab.key}
              onClick={() => setStatusFilter(tab.key)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                statusFilter === tab.key
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-6 py-3.5">Rental ID</th>
                <th className="px-6 py-3.5">Customer</th>
                <th className="px-6 py-3.5">Borrow → Expected Return</th>
                <th className="px-6 py-3.5 text-center">Pending Units</th>
                <th className="px-6 py-3.5 text-right">Total</th>
                <th className="px-6 py-3.5 text-right">Balance</th>
                <th className="px-6 py-3.5">Rental Status</th>
                <th className="px-6 py-3.5">Payment</th>
                <th className="px-6 py-3.5 text-right">View</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={9} className="px-6 py-10 text-center text-slate-400">
                    Loading rentals...
                  </td>
                </tr>
              ) : rentals.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-6 py-10 text-center text-slate-500">
                    No rental transactions found.
                  </td>
                </tr>
              ) : (
                rentals.map((r) => (
                  <tr
                    key={r.rental_id}
                    onClick={() => openDetail(r.rental_id)}
                    className={`cursor-pointer transition-colors ${
                      r.is_overdue === 1
                        ? 'bg-rose-50/45 hover:bg-rose-50/80'
                        : 'hover:bg-slate-50/80'
                    }`}
                  >
                    <td className="px-6 py-3.5 font-mono text-xs font-bold text-slate-800">
                      {r.rental_code}
                    </td>
                    <td className="px-6 py-3.5">
                      <div className="font-semibold text-slate-900">{r.customer_name}</div>
                      <div className="text-[11px] font-mono text-amber-700">{r.customer_code}</div>
                    </td>
                    <td className="px-6 py-3.5 text-xs text-slate-600">
                      <div>
                        {formatDate(r.borrow_date)} → {formatDate(r.expected_return_date)}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {r.rental_days} day(s)
                        {r.is_overdue === 1 && (
                          <span className="ml-1.5 text-rose-600 font-bold">
                            • {r.overdue_days}d overdue
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-3.5 text-center font-semibold tabular-nums">
                      {r.pending_units} / {r.total_units}
                    </td>
                    <td className="px-6 py-3.5 text-right font-bold tabular-nums">
                      {formatCurrency(r.total_amount, currency)}
                    </td>
                    <td className="px-6 py-3.5 text-right font-semibold text-rose-600 tabular-nums">
                      {formatCurrency(r.outstanding_balance, currency)}
                    </td>
                    <td className="px-6 py-3.5">
                      <StatusBadge status={r.rental_status} />
                    </td>
                    <td className="px-6 py-3.5">
                      <StatusBadge status={r.payment_status} />
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openDetail(r.rental_id);
                        }}
                        className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Detail & Receipt Modal */}
      <Modal
        open={Boolean(selectedRental)}
        onClose={() => setSelectedRental(null)}
        title={
          selectedRental && !selectedRental.loading
            ? `Rental ${selectedRental.rental_code}`
            : 'Loading Rental...'
        }
        maxWidth="max-w-3xl"
      >
        {loadingDetail || !selectedRental || selectedRental.loading ? (
          <div className="py-10 text-center text-sm text-slate-500">Fetching transaction details...</div>
        ) : (
          <div className="space-y-5">
            <div className="grid sm:grid-cols-2 gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200 text-sm">
              <div>
                <div className="text-xs text-slate-500">Customer</div>
                <div className="font-bold text-slate-900">
                  {selectedRental.customer_name} ({selectedRental.customer_code})
                </div>
                <div className="text-xs text-slate-600">{selectedRental.customer_phone}</div>
              </div>
              <div className="sm:text-right">
                <div className="text-xs text-slate-500">Rental Period ({selectedRental.rental_days} days)</div>
                <div className="font-semibold text-slate-900">
                  {formatDate(selectedRental.borrow_date)} → {formatDate(selectedRental.expected_return_date)}
                </div>
                <div className="mt-1 flex sm:justify-end gap-2">
                  <StatusBadge status={selectedRental.rental_status} />
                  <StatusBadge status={selectedRental.payment_status} />
                </div>
              </div>
            </div>

            <div>
              <h4 className="text-xs font-bold uppercase text-slate-500 mb-2">
                Borrowed Equipment (Rates Locked at Booking)
              </h4>
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-2.5">Item</th>
                      <th className="px-4 py-2.5 text-center">Qty</th>
                      <th className="px-4 py-2.5 text-right">Booking Rate/Day</th>
                      <th className="px-4 py-2.5 text-right">Line Total</th>
                      <th className="px-4 py-2.5">Return Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {selectedRental.items.map((item) => (
                      <tr key={item.rental_item_id}>
                        <td className="px-4 py-2.5 font-medium text-slate-900">{item.item_name}</td>
                        <td className="px-4 py-2.5 text-center tabular-nums">{item.quantity}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums">
                          {formatCurrency(item.daily_rate_at_booking, currency)}
                        </td>
                        <td className="px-4 py-2.5 text-right font-semibold tabular-nums">
                          {formatCurrency(item.line_total, currency)}
                        </td>
                        <td className="px-4 py-2.5">
                          <StatusBadge status={item.return_status} />
                          {item.return_timing && (
                            <span className="ml-1.5 text-[11px] text-slate-500">
                              ({item.return_timing})
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="grid sm:grid-cols-4 gap-3 p-4 rounded-xl bg-slate-900 text-white text-sm">
              <div>
                <div className="text-[11px] text-slate-400">Base Rent</div>
                <div className="font-bold tabular-nums">{formatCurrency(selectedRental.base_amount, currency)}</div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Late Fees</div>
                <div className="font-bold text-rose-400 tabular-nums">
                  {formatCurrency(selectedRental.late_fee_amount, currency)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Amount Paid</div>
                <div className="font-bold text-emerald-400 tabular-nums">
                  {formatCurrency(selectedRental.amount_paid, currency)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Outstanding</div>
                <div className="font-bold text-amber-400 tabular-nums">
                  {formatCurrency(selectedRental.outstanding_balance, currency)}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap justify-between items-center gap-3 pt-1 no-print">
              <div className="flex gap-2">
                <Link
                  to="/admin/returns"
                  className="px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700"
                >
                  Process Returns
                </Link>
                <Link
                  to="/admin/payments"
                  className="px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700"
                >
                  Record Payment
                </Link>
              </div>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
              >
                <Printer className="w-4 h-4" />
                Print Receipt
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
