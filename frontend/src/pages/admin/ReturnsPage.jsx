import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, RotateCcw, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { apiFetch } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { formatCurrency, formatDate, todayStr } from '../../utils/format.js';
import { StatusBadge } from '../../components/StatusBadge.jsx';
import { Modal } from '../../components/Modal.jsx';

export function ReturnsPage() {
  const [searchParams] = useSearchParams();
  const initialStatus = searchParams.get('status') || 'ALL';

  const [rentalItems, setRentalItems] = useState([]);
  const [returnSettings, setReturnSettings] = useState(null);
  const [statusFilter, setStatusFilter] = useState(initialStatus);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [activeItem, setActiveItem] = useState(null);
  const [actualReturnDate, setActualReturnDate] = useState(todayStr());
  const [conditionNotes, setConditionNotes] = useState('');
  const [preview, setPreview] = useState(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const { settings } = useAuth();
  const { showToast } = useToast();
  const currency = settings?.currency_symbol || '₹';

  const loadReturns = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter !== 'ALL') params.set('status', statusFilter);
      if (search.trim()) params.set('search', search.trim());
      const res = await apiFetch(`/admin/returns?${params.toString()}`);
      setRentalItems(res.rental_items);
      setReturnSettings(res.settings);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search, showToast]);

  useEffect(() => {
    const t = setTimeout(loadReturns, 200);
    return () => clearTimeout(t);
  }, [loadReturns]);

  const fetchPreview = useCallback(async (rentalItemId, dateStr) => {
    setLoadingPreview(true);
    try {
      const res = await apiFetch(
        `/admin/returns/${rentalItemId}/preview?actual_return_date=${encodeURIComponent(dateStr)}`
      );
      setPreview(res.preview);
    } catch (err) {
      setPreview({ error: err.message });
    } finally {
      setLoadingPreview(false);
    }
  }, []);

  const openReturnModal = (row) => {
    const today = todayStr();
    setActiveItem(row);
    setActualReturnDate(today);
    setConditionNotes('');
    fetchPreview(row.rental_item_id, today);
  };

  const handleDateChange = (val) => {
    setActualReturnDate(val);
    if (activeItem && val) {
      fetchPreview(activeItem.rental_item_id, val);
    }
  };

  const handleConfirmReturn = async (e) => {
    e.preventDefault();
    if (!activeItem) return;
    setSubmitting(true);
    try {
      const res = await apiFetch(`/admin/returns/${activeItem.rental_item_id}/submit`, {
        method: 'POST',
        body: {
          actual_return_date: actualReturnDate,
          condition_notes: conditionNotes,
        },
      });
      showToast(res.message);
      setActiveItem(null);
      loadReturns();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Return Management</h2>
          <p className="text-sm text-slate-500">
            Track submitted vs pending items, identify overdue returns, calculate late fees, and restore inventory
          </p>
        </div>
        {returnSettings && (
          <div className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs text-slate-600">
            Late Fee Policy:{' '}
            {returnSettings.late_fee_enabled ? (
              <strong className="text-slate-900">
                {returnSettings.late_fee_mode === 'PERCENT_OF_DAILY_RATE'
                  ? `${returnSettings.late_fee_rate}% of daily rate / overdue day / unit`
                  : `${formatCurrency(returnSettings.late_fee_rate, currency)} / overdue day / unit`}
              </strong>
            ) : (
              <strong>Disabled</strong>
            )}
          </div>
        )}
      </div>

      {/* Filter Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col md:flex-row gap-3 justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by customer name, ID, rental ID, or equipment..."
            className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200 text-sm"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            { key: 'ALL', label: 'All Items' },
            { key: 'NOT SUBMITTED', label: 'Not Submitted' },
            { key: 'OVERDUE', label: 'Overdue Only' },
            { key: 'SUBMITTED', label: 'Submitted' },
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
                <th className="px-5 py-3.5">Customer</th>
                <th className="px-5 py-3.5">Item & Rental ID</th>
                <th className="px-5 py-3.5">Borrowing Date</th>
                <th className="px-5 py-3.5">Expected Return</th>
                <th className="px-5 py-3.5 text-right">Rental Amount</th>
                <th className="px-5 py-3.5">Return Status</th>
                <th className="px-5 py-3.5">Timing / Late Fee</th>
                <th className="px-5 py-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-6 py-10 text-center text-slate-400">
                    Loading return records...
                  </td>
                </tr>
              ) : rentalItems.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-10 text-center text-slate-500">
                    No rented items match the selected filter.
                  </td>
                </tr>
              ) : (
                rentalItems.map((row) => {
                  const isOverdue = row.is_overdue === 1;
                  return (
                    <tr
                      key={row.rental_item_id}
                      className={
                        isOverdue
                          ? 'bg-rose-50/75 hover:bg-rose-50 transition-colors'
                          : 'hover:bg-slate-50/70 transition-colors'
                      }
                    >
                      <td className="px-5 py-3.5">
                        <div className="font-semibold text-slate-900">{row.customer_name}</div>
                        <div className="text-[11px] font-mono text-amber-700">{row.customer_code}</div>
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="font-semibold text-slate-900">
                          {row.quantity}× {row.item_name}
                        </div>
                        <div className="text-[11px] font-mono text-slate-500">{row.rental_code}</div>
                      </td>
                      <td className="px-5 py-3.5 text-slate-600">{formatDate(row.borrow_date)}</td>
                      <td className="px-5 py-3.5">
                        <div className={isOverdue ? 'font-bold text-rose-700' : 'text-slate-700'}>
                          {formatDate(row.expected_return_date)}
                        </div>
                        {isOverdue && (
                          <div className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-600 mt-0.5">
                            <AlertTriangle className="w-3 h-3" />
                            Overdue by {row.current_overdue_days}d
                          </div>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right font-semibold tabular-nums">
                        {formatCurrency(row.line_total, currency)}
                      </td>
                      <td className="px-5 py-3.5">
                        <StatusBadge status={row.return_status} />
                      </td>
                      <td className="px-5 py-3.5">
                        {row.return_status === 'SUBMITTED' ? (
                          <div>
                            <StatusBadge status={row.return_timing} />
                            <div className="text-[11px] text-slate-500 mt-1">
                              Returned {formatDate(row.actual_return_date)}
                              {row.late_fee_charged > 0 && (
                                <span className="text-rose-600 font-semibold ml-1">
                                  (+{formatCurrency(row.late_fee_charged, currency)})
                                </span>
                              )}
                            </div>
                          </div>
                        ) : isOverdue ? (
                          <div className="text-xs font-semibold text-rose-700 tabular-nums">
                            Est. late fee: {formatCurrency(row.estimated_today_late_fee, currency)}
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">On schedule</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        {row.return_status === 'NOT SUBMITTED' ? (
                          <button
                            onClick={() => openReturnModal(row)}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                              isOverdue
                                ? 'bg-rose-600 hover:bg-rose-700 text-white'
                                : 'bg-slate-900 hover:bg-slate-800 text-white'
                            }`}
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            Mark Submitted
                          </button>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600">
                            <CheckCircle2 className="w-4 h-4" />
                            Completed
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Process Return Modal */}
      <Modal
        open={Boolean(activeItem)}
        onClose={() => setActiveItem(null)}
        title="Process Equipment Return"
        subtitle={
          activeItem
            ? `${activeItem.quantity}× ${activeItem.item_name} — ${activeItem.customer_name} (${activeItem.rental_code})`
            : ''
        }
      >
        {activeItem && (
          <form onSubmit={handleConfirmReturn} className="space-y-4">
            <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
              <div>
                <div className="text-slate-500">Borrowing Date</div>
                <div className="font-semibold text-slate-900 mt-0.5">
                  {formatDate(activeItem.borrow_date)}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Expected Return Date</div>
                <div className="font-semibold text-slate-900 mt-0.5">
                  {formatDate(activeItem.expected_return_date)}
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Actual Return Date *
              </label>
              <input
                type="date"
                required
                min={activeItem.borrow_date}
                value={actualReturnDate}
                onChange={(e) => handleDateChange(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            {/* Live Timing & Late Fee Preview */}
            <div className="p-4 rounded-xl border border-slate-200 bg-slate-900 text-white space-y-2">
              {loadingPreview ? (
                <div className="text-xs text-slate-400">Calculating return status & late fee...</div>
              ) : preview?.error ? (
                <div className="text-xs text-rose-400">{preview.error}</div>
              ) : preview ? (
                <>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-300">Return Classification</span>
                    <StatusBadge status={preview.returnTiming} />
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-300">Schedule Difference</span>
                    <span className="font-semibold">
                      {preview.daysDifference === 0
                        ? 'Returned exactly on due date'
                        : preview.daysDifference < 0
                        ? `${Math.abs(preview.daysDifference)} day(s) early`
                        : `${preview.daysDifference} day(s) overdue`}
                    </span>
                  </div>
                  <div className="border-t border-slate-700 pt-2 flex items-center justify-between">
                    <span className="text-xs text-slate-300">Automatic Late Fee</span>
                    <span className="text-lg font-extrabold text-amber-400 tabular-nums">
                      {formatCurrency(preview.lateFeeCharged, currency)}
                    </span>
                  </div>
                </>
              ) : null}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Inspection / Condition Notes
              </label>
              <textarea
                rows={2}
                value={conditionNotes}
                onChange={(e) => setConditionNotes(e.target.value)}
                placeholder="Clean, working condition, accessories intact..."
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setActiveItem(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 text-sm font-medium text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || Boolean(preview?.error)}
                className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-sm font-bold disabled:opacity-60"
              >
                {submitting ? 'Submitting Return...' : 'Confirm Return & Restore Stock'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
