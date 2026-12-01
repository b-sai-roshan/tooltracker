import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Mail,
  Phone,
  MapPin,
  Calendar,
  Edit3,
  PlusCircle,
  Package,
  History,
  CreditCard,
  Upload,
} from 'lucide-react';
import { apiFetch } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { formatCurrency, formatDate } from '../../utils/format.js';
import { StatusBadge } from '../../components/StatusBadge.jsx';
import { Modal } from '../../components/Modal.jsx';

export function CustomerDetailPage() {
  const { id } = useParams();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editOpen, setEditOpen] = useState(false);
  const [formFields, setFormFields] = useState({
    full_name: '',
    email: '',
    phone: '',
    address: '',
  });
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState(null);
  const [saving, setSaving] = useState(false);

  const { settings } = useAuth();
  const { showToast } = useToast();
  const currency = settings?.currency_symbol || '₹';

  const loadProfile = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch(`/admin/customers/${id}`);
      setProfile(res);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [id, showToast]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const openEdit = () => {
    if (!profile) return;
    const c = profile.customer;
    setFormFields({
      full_name: c.full_name,
      email: c.email,
      phone: c.phone,
      address: c.address,
    });
    setPhotoFile(null);
    setPhotoPreview(c.profile_photo);
    setEditOpen(true);
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('full_name', formFields.full_name);
      fd.append('email', formFields.email);
      fd.append('phone', formFields.phone);
      fd.append('address', formFields.address);
      if (photoFile) fd.append('profile_photo', photoFile);

      const updated = await apiFetch(`/admin/customers/${id}`, {
        method: 'PUT',
        body: fd,
      });
      setProfile(updated);
      setEditOpen(false);
      showToast('Customer profile updated.');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="p-8 text-sm text-slate-500">Loading customer profile...</div>;
  }

  if (!profile) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-3">
        <p className="text-slate-700 font-semibold">Customer not found.</p>
        <Link to="/admin/customers" className="text-sm text-amber-600 font-semibold hover:underline">
          ← Back to Customers
        </Link>
      </div>
    );
  }

  const { customer, currentlyBorrowedItems, previouslyBorrowedItems, rentals, payments } = profile;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/admin/customers"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Customers
        </Link>
        <div className="flex items-center gap-2.5">
          <button
            onClick={openEdit}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-sm font-semibold text-slate-700"
          >
            <Edit3 className="w-4 h-4" />
            Edit Details
          </button>
          <Link
            to={`/admin/rentals/new?customerId=${customer.id}`}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-sm font-bold"
          >
            <PlusCircle className="w-4 h-4" />
            Create Rental
          </Link>
        </div>
      </div>

      {/* Customer Identity Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="flex items-start sm:items-center gap-5">
          <img
            src={customer.profile_photo || '/assets/avatars/avatar-default.svg'}
            alt={customer.full_name}
            className="w-24 h-24 rounded-2xl object-cover border border-slate-200 bg-slate-100 shrink-0"
          />
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-2xl font-bold text-slate-900">{customer.full_name}</h2>
              <span className="px-3 py-1 rounded-full bg-amber-100 text-amber-800 font-mono text-xs font-bold">
                {customer.customer_code}
              </span>
            </div>
            <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <Phone className="w-4 h-4 text-slate-400" />
                {customer.phone}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Mail className="w-4 h-4 text-slate-400" />
                {customer.email}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-slate-400" />
                Registered {formatDate(customer.registration_date)}
              </span>
            </div>
            <div className="flex items-start gap-1.5 text-sm text-slate-500">
              <MapPin className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
              <span>{customer.address}</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 shrink-0">
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
            <div className="text-[11px] font-semibold text-slate-500 uppercase">Transactions</div>
            <div className="text-xl font-extrabold text-slate-900 mt-1 tabular-nums">
              {customer.total_rentals}
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200">
            <div className="text-[11px] font-semibold text-amber-700 uppercase">Borrowed Now</div>
            <div className="text-xl font-extrabold text-amber-900 mt-1 tabular-nums">
              {customer.currently_borrowed_qty}
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200">
            <div className="text-[11px] font-semibold text-emerald-700 uppercase">Total Paid</div>
            <div className="text-xl font-extrabold text-emerald-800 mt-1 tabular-nums">
              {formatCurrency(customer.total_paid, currency)}
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200">
            <div className="text-[11px] font-semibold text-rose-700 uppercase">Pending Due</div>
            <div className="text-xl font-extrabold text-rose-700 mt-1 tabular-nums">
              {formatCurrency(customer.pending_payments, currency)}
            </div>
          </div>
        </div>
      </div>

      {/* Currently Borrowed & Previously Borrowed */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Package className="w-5 h-5 text-amber-500" />
              <h3 className="font-bold text-slate-900">Currently Borrowed Items</h3>
            </div>
            <Link to="/admin/returns" className="text-xs font-semibold text-amber-600 hover:underline">
              Process Returns →
            </Link>
          </div>
          {currentlyBorrowedItems.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">No active borrowed items.</div>
          ) : (
            <div className="divide-y divide-slate-100">
              {currentlyBorrowedItems.map((item) => (
                <div
                  key={item.rental_item_id}
                  className={`px-6 py-3.5 flex items-center justify-between gap-4 ${
                    item.is_overdue === 1 ? 'bg-rose-50/60' : ''
                  }`}
                >
                  <div>
                    <div className="font-semibold text-slate-900">
                      {item.quantity}× {item.item_name}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {item.rental_code} • Borrowed {formatDate(item.borrow_date)} • Due{' '}
                      {formatDate(item.expected_return_date)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-bold text-slate-900 tabular-nums">
                      {formatCurrency(item.line_total, currency)}
                    </div>
                    <div className="mt-1">
                      <StatusBadge
                        status={item.is_overdue === 1 ? 'OVERDUE' : 'NOT SUBMITTED'}
                        label={
                          item.is_overdue === 1
                            ? `OVERDUE ${item.current_overdue_days}d`
                            : 'NOT SUBMITTED'
                        }
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-2">
            <History className="w-5 h-5 text-emerald-500" />
            <h3 className="font-bold text-slate-900">Previously Borrowed Items</h3>
          </div>
          {previouslyBorrowedItems.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">No returned items yet.</div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
              {previouslyBorrowedItems.map((item) => (
                <div key={item.rental_item_id} className="px-6 py-3.5 flex items-center justify-between gap-4">
                  <div>
                    <div className="font-semibold text-slate-900">
                      {item.quantity}× {item.item_name}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {item.rental_code} • Returned {formatDate(item.actual_return_date)}
                      {item.late_fee_charged > 0 && (
                        <span className="text-rose-600 font-semibold ml-1">
                          (+{formatCurrency(item.late_fee_charged, currency)} late fee)
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-semibold text-slate-900 tabular-nums">
                      {formatCurrency(item.line_total, currency)}
                    </div>
                    <div className="mt-1">
                      <StatusBadge status={item.return_timing} />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Rental History & Payment Ledger */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100">
            <h3 className="font-bold text-slate-900">Rental Transaction History</h3>
          </div>
          {rentals.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">No rental transactions yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="px-5 py-3">Rental ID</th>
                    <th className="px-5 py-3">Dates</th>
                    <th className="px-5 py-3 text-right">Total</th>
                    <th className="px-5 py-3 text-right">Balance</th>
                    <th className="px-5 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rentals.map((r) => (
                    <tr key={r.rental_id}>
                      <td className="px-5 py-3 font-mono text-xs font-bold">{r.rental_code}</td>
                      <td className="px-5 py-3 text-xs text-slate-600">
                        {formatDate(r.borrow_date)} → {formatDate(r.expected_return_date)}
                      </td>
                      <td className="px-5 py-3 text-right font-semibold tabular-nums">
                        {formatCurrency(r.total_amount, currency)}
                      </td>
                      <td className="px-5 py-3 text-right font-semibold text-rose-600 tabular-nums">
                        {formatCurrency(r.outstanding_balance, currency)}
                      </td>
                      <td className="px-5 py-3">
                        <StatusBadge status={r.payment_status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-emerald-500" />
              <h3 className="font-bold text-slate-900">Payment Ledger</h3>
            </div>
            <Link to="/admin/payments" className="text-xs font-semibold text-amber-600 hover:underline">
              Record Payment →
            </Link>
          </div>
          {payments.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">No payments recorded.</div>
          ) : (
            <div className="divide-y divide-slate-100">
              {payments.map((p) => (
                <div key={p.id} className="px-6 py-3.5 flex items-center justify-between gap-3">
                  <div>
                    <div className="font-mono text-xs font-bold text-slate-800">{p.payment_code}</div>
                    <div className="text-xs text-slate-500">
                      {p.rental_code} • {formatDate(p.payment_date)} • {p.payment_method}
                    </div>
                  </div>
                  <div className="font-bold text-emerald-600 tabular-nums">
                    {formatCurrency(p.amount_paid, currency)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Edit Modal */}
      <Modal open={editOpen} onClose={() => setEditOpen(false)} title="Edit Customer Details">
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-slate-100 border border-slate-200 overflow-hidden flex items-center justify-center shrink-0">
              {photoPreview ? (
                <img src={photoPreview} alt="Preview" className="w-full h-full object-cover" />
              ) : (
                <Upload className="w-6 h-6 text-slate-400" />
              )}
            </div>
            <div className="flex-1">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Update Photo</label>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  setPhotoFile(f);
                  const r = new FileReader();
                  r.onload = () => setPhotoPreview(r.result);
                  r.readAsDataURL(f);
                }}
                className="block w-full text-xs text-slate-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-amber-50 file:text-amber-700 cursor-pointer"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name *</label>
            <input
              type="text"
              required
              value={formFields.full_name}
              onChange={(e) => setFormFields({ ...formFields, full_name: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Phone *</label>
              <input
                type="tel"
                required
                value={formFields.phone}
                onChange={(e) => setFormFields({ ...formFields, phone: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email *</label>
              <input
                type="email"
                required
                value={formFields.email}
                onChange={(e) => setFormFields({ ...formFields, email: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Address *</label>
            <textarea
              required
              rows={2}
              value={formFields.address}
              onChange={(e) => setFormFields({ ...formFields, address: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setEditOpen(false)}
              className="px-4 py-2 rounded-xl bg-slate-100 text-sm font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-sm font-bold"
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
