import { useCallback, useEffect, useState } from 'react';
import { Search, CreditCard, PlusCircle } from 'lucide-react';
import { apiFetch } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { formatCurrency, formatDate, todayStr } from '../../utils/format.js';
import { StatusBadge } from '../../components/StatusBadge.jsx';
import { Modal } from '../../components/Modal.jsx';

export function PaymentsPage() {
  const [rentals, setRentals] = useState([]);
  const [ledger, setLedger] = useState([]);
  const [totals, setTotals] = useState({ total_billed: 0, total_received: 0, total_outstanding: 0 });
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [payModalRental, setPayModalRental] = useState(null);
  const [amountPaid, setAmountPaid] = useState('');
  const [paymentDate, setPaymentDate] = useState(todayStr());
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const { settings } = useAuth();
  const { showToast } = useToast();
  const currency = settings?.currency_symbol || '₹';

  const loadPayments = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter !== 'ALL') params.set('status', statusFilter);
      if (search.trim()) params.set('search', search.trim());
      const res = await apiFetch(`/admin/payments?${params.toString()}`);
      setRentals(res.rentals);
      setLedger(res.ledger);
      setTotals(res.totals);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search, showToast]);

  useEffect(() => {
    const t = setTimeout(loadPayments, 200);
    return () => clearTimeout(t);
  }, [loadPayments]);

  const openPayModal = (rental) => {
    setPayModalRental(rental);
    setAmountPaid(String(rental.outstanding_balance));
    setPaymentDate(todayStr());
    setPaymentMethod('CASH');
    setNotes('');
  };

  const handleRecordPayment = async (e) => {
    e.preventDefault();
    if (!payModalRental) return;
    setSaving(true);
    try {
      const res = await apiFetch('/admin/payments', {
        method: 'POST',
        body: {
          rental_id: payModalRental.rental_id,
          amount_paid: Number(amountPaid),
          payment_date: paymentDate,
          payment_method: paymentMethod,
          notes,
        },
      });
      showToast(res.message);
      setPayModalRental(null);
      loadPayments();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Payment Management</h2>
        <p className="text-sm text-slate-500">
          Record rental settlements and monitor balances. Only received payments count toward shop profit.
        </p>
      </div>

      {/* Totals Strip */}
      <div className="grid sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="text-xs font-bold uppercase text-slate-500">Total Billed (Rent + Late Fees)</div>
          <div className="text-2xl font-extrabold text-slate-900 tabular-nums mt-1.5">
            {formatCurrency(totals.total_billed, currency)}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-emerald-200 p-5">
          <div className="text-xs font-bold uppercase text-emerald-700">Total Revenue Received</div>
          <div className="text-2xl font-extrabold text-emerald-700 tabular-nums mt-1.5">
            {formatCurrency(totals.total_received, currency)}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-rose-200 p-5">
          <div className="text-xs font-bold uppercase text-rose-700">Outstanding Unpaid Balance</div>
          <div className="text-2xl font-extrabold text-rose-600 tabular-nums mt-1.5">
            {formatCurrency(totals.total_outstanding, currency)}
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col md:flex-row gap-3 justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by customer name, ID, or rental ID..."
            className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200 text-sm"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {['ALL', 'UNPAID', 'PARTIALLY PAID', 'PAID'].map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                statusFilter === st
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Rentals Payment Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-5 py-3.5">Customer</th>
                <th className="px-5 py-3.5">Rental ID</th>
                <th className="px-5 py-3.5 text-right">Total Rental Amount</th>
                <th className="px-5 py-3.5 text-right">Amount Paid</th>
                <th className="px-5 py-3.5 text-right">Outstanding Balance</th>
                <th className="px-5 py-3.5">Last Payment Date</th>
                <th className="px-5 py-3.5">Payment Status</th>
                <th className="px-5 py-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-6 py-10 text-center text-slate-400">
                    Loading payment records...
                  </td>
                </tr>
              ) : rentals.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-10 text-center text-slate-500">
                    No matching rental billing records.
                  </td>
                </tr>
              ) : (
                rentals.map((r) => (
                  <tr key={r.rental_id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <div className="font-semibold text-slate-900">{r.customer_name}</div>
                      <div className="text-[11px] font-mono text-amber-700">{r.customer_code}</div>
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs font-bold text-slate-800">
                      {r.rental_code}
                    </td>
                    <td className="px-5 py-3.5 text-right font-semibold tabular-nums">
                      {formatCurrency(r.total_amount, currency)}
                      {r.late_fee_amount > 0 && (
                        <div className="text-[11px] text-rose-600">
                          incl. {formatCurrency(r.late_fee_amount, currency)} late fee
                        </div>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-right font-semibold text-emerald-600 tabular-nums">
                      {formatCurrency(r.amount_paid, currency)}
                    </td>
                    <td className="px-5 py-3.5 text-right font-bold text-rose-600 tabular-nums">
                      {formatCurrency(r.outstanding_balance, currency)}
                    </td>
                    <td className="px-5 py-3.5 text-slate-600">
                      {r.last_payment_date ? formatDate(r.last_payment_date) : '—'}
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge status={r.payment_status} />
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      {r.outstanding_balance > 0 ? (
                        <button
                          onClick={() => openPayModal(r)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-bold transition-colors"
                        >
                          <PlusCircle className="w-3.5 h-3.5" />
                          Record Payment
                        </button>
                      ) : (
                        <span className="text-xs font-semibold text-emerald-600">Settled</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Individual Payment Ledger */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-2">
          <CreditCard className="w-5 h-5 text-emerald-500" />
          <h3 className="font-bold text-slate-900">Recent Payment Receipts Ledger</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-5 py-3">Payment ID</th>
                <th className="px-5 py-3">Rental ID</th>
                <th className="px-5 py-3">Customer</th>
                <th className="px-5 py-3">Date</th>
                <th className="px-5 py-3">Method</th>
                <th className="px-5 py-3">Notes</th>
                <th className="px-5 py-3 text-right">Amount Received</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {ledger.map((p) => (
                <tr key={p.id}>
                  <td className="px-5 py-3 font-mono text-xs font-bold text-slate-800">
                    {p.payment_code}
                  </td>
                  <td className="px-5 py-3 font-mono text-xs text-slate-600">{p.rental_code}</td>
                  <td className="px-5 py-3 font-medium text-slate-900">
                    {p.customer_name}{' '}
                    <span className="font-mono text-xs text-slate-400">({p.customer_code})</span>
                  </td>
                  <td className="px-5 py-3 text-slate-600">{formatDate(p.payment_date)}</td>
                  <td className="px-5 py-3">
                    <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-xs font-semibold">
                      {p.payment_method}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-xs text-slate-500">{p.notes || '—'}</td>
                  <td className="px-5 py-3 text-right font-bold text-emerald-600 tabular-nums">
                    +{formatCurrency(p.amount_paid, currency)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Record Payment Modal */}
      <Modal
        open={Boolean(payModalRental)}
        onClose={() => setPayModalRental(null)}
        title="Record Rental Payment"
        subtitle={
          payModalRental
            ? `${payModalRental.rental_code} • ${payModalRental.customer_name} (${payModalRental.customer_code})`
            : ''
        }
      >
        {payModalRental && (
          <form onSubmit={handleRecordPayment} className="space-y-4">
            <div className="grid grid-cols-3 gap-2 p-3.5 rounded-xl bg-slate-900 text-white text-xs">
              <div>
                <div className="text-slate-400">Total Bill</div>
                <div className="font-bold text-sm tabular-nums mt-0.5">
                  {formatCurrency(payModalRental.total_amount, currency)}
                </div>
              </div>
              <div>
                <div className="text-slate-400">Paid So Far</div>
                <div className="font-bold text-sm text-emerald-400 tabular-nums mt-0.5">
                  {formatCurrency(payModalRental.amount_paid, currency)}
                </div>
              </div>
              <div>
                <div className="text-slate-400">Balance Due</div>
                <div className="font-bold text-sm text-amber-400 tabular-nums mt-0.5">
                  {formatCurrency(payModalRental.outstanding_balance, currency)}
                </div>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Amount ({currency}) *
                </label>
                <input
                  type="number"
                  required
                  min="0.01"
                  max={payModalRental.outstanding_balance}
                  step="0.01"
                  value={amountPaid}
                  onChange={(e) => setAmountPaid(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-bold tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Payment Date *
                </label>
                <input
                  type="date"
                  required
                  value={paymentDate}
                  onChange={(e) => setPaymentDate(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Payment Method *
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white"
              >
                <option value="CASH">CASH</option>
                <option value="UPI">UPI</option>
                <option value="CARD">CARD</option>
                <option value="BANK_TRANSFER">BANK TRANSFER</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Notes</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Transaction ref or remarks (optional)"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setPayModalRental(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 text-sm font-medium text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-sm font-bold disabled:opacity-60"
              >
                {saving ? 'Recording...' : 'Save Payment'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
