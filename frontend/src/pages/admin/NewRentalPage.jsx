import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Search,
  UserCheck,
  Plus,
  Trash2,
  Calculator,
  Calendar,
  CheckCircle2,
  ArrowRight,
  Wrench,
} from 'lucide-react';
import { apiFetch } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import {
  addDaysStr,
  calcRentalDays,
  formatCurrency,
  formatDate,
  todayStr,
} from '../../utils/format.js';

export function NewRentalPage() {
  const [searchParams] = useSearchParams();
  const initialCustomerId = searchParams.get('customerId');

  const [customers, setCustomers] = useState([]);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const [customerSearch, setCustomerSearch] = useState('');
  const [selectedCustomerId, setSelectedCustomerId] = useState(initialCustomerId ? Number(initialCustomerId) : '');
  const [borrowDate, setBorrowDate] = useState(todayStr());
  const [expectedReturnDate, setExpectedReturnDate] = useState(addDaysStr(todayStr(), 5));

  const [cart, setCart] = useState([]); // [{ item_id, quantity }]
  const [itemSearch, setItemSearch] = useState('');

  const [paymentOption, setPaymentOption] = useState('NONE'); // NONE | FULL | PARTIAL
  const [partialAmount, setPartialAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [notes, setNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [createdRental, setCreatedRental] = useState(null);

  const { settings } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const currency = settings?.currency_symbol || '₹';

  const loadData = async () => {
    setLoading(true);
    try {
      const [custRes, itemRes] = await Promise.all([
        apiFetch('/admin/customers'),
        apiFetch('/admin/items'),
      ]);
      setCustomers(custRes.customers);
      setItems(itemRes.items);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const selectedCustomer = useMemo(
    () => customers.find((c) => c.id === Number(selectedCustomerId)) || null,
    [customers, selectedCustomerId]
  );

  const filteredCustomers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    if (!q) return customers.slice(0, 8);
    return customers.filter(
      (c) =>
        c.customer_code.toLowerCase().includes(q) ||
        c.full_name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q)
    );
  }, [customers, customerSearch]);

  const availableItems = useMemo(() => {
    const q = itemSearch.trim().toLowerCase();
    return items.filter((item) => {
      const matches =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.item_code.toLowerCase().includes(q) ||
        item.category_name.toLowerCase().includes(q);
      return matches && item.status !== 'RETIRED';
    });
  }, [items, itemSearch]);

  const rentalDays = useMemo(
    () => calcRentalDays(borrowDate, expectedReturnDate),
    [borrowDate, expectedReturnDate]
  );

  const cartDetails = useMemo(() => {
    return cart
      .map((line) => {
        const item = items.find((i) => i.id === line.item_id);
        if (!item) return null;
        const validDays = Math.max(0, rentalDays);
        const lineTotal = Number(item.daily_rate) * line.quantity * validDays;
        return {
          ...line,
          item,
          dailyRate: Number(item.daily_rate),
          lineTotal,
        };
      })
      .filter(Boolean);
  }, [cart, items, rentalDays]);

  const grandTotal = useMemo(
    () => cartDetails.reduce((acc, row) => acc + row.lineTotal, 0),
    [cartDetails]
  );

  const addItemToCart = (item) => {
    if (item.status !== 'AVAILABLE' || item.available_quantity < 1) {
      showToast(`"${item.name}" is out of stock or unavailable.`, 'error');
      return;
    }
    setCart((prev) => {
      const existing = prev.find((p) => p.item_id === item.id);
      if (existing) {
        if (existing.quantity >= item.available_quantity) {
          showToast(`Maximum available stock (${item.available_quantity}) reached for ${item.name}.`, 'info');
          return prev;
        }
        return prev.map((p) =>
          p.item_id === item.id ? { ...p, quantity: p.quantity + 1 } : p
        );
      }
      return [...prev, { item_id: item.id, quantity: 1 }];
    });
  };

  const updateCartQty = (itemId, rawQty) => {
    const item = items.find((i) => i.id === itemId);
    if (!item) return;
    const qty = Math.max(1, Math.min(item.available_quantity, Number(rawQty) || 1));
    setCart((prev) =>
      prev.map((p) => (p.item_id === itemId ? { ...p, quantity: qty } : p))
    );
  };

  const removeFromCart = (itemId) => {
    setCart((prev) => prev.filter((p) => p.item_id !== itemId));
  };

  const handleSubmitRental = async (e) => {
    e.preventDefault();
    if (!selectedCustomer) {
      showToast('Please select a customer first.', 'error');
      return;
    }
    if (rentalDays < 1) {
      showToast('Expected return date cannot be earlier than borrowing date.', 'error');
      return;
    }
    if (cartDetails.length === 0) {
      showToast('Please select at least one hardware item.', 'error');
      return;
    }

    let initialPayment = null;
    if (paymentOption === 'FULL' && grandTotal > 0) {
      initialPayment = { amount: grandTotal, payment_method: paymentMethod };
    } else if (paymentOption === 'PARTIAL') {
      const amt = Number(partialAmount);
      if (!amt || amt <= 0 || amt > grandTotal) {
        showToast('Enter a valid partial payment amount within total rental cost.', 'error');
        return;
      }
      initialPayment = { amount: amt, payment_method: paymentMethod };
    }

    setSubmitting(true);
    try {
      const res = await apiFetch('/admin/rentals', {
        method: 'POST',
        body: {
          customer_id: selectedCustomer.id,
          borrow_date: borrowDate,
          expected_return_date: expectedReturnDate,
          items: cartDetails.map((c) => ({ item_id: c.item_id, quantity: c.quantity })),
          initial_payment: initialPayment,
          notes,
        },
      });
      setCreatedRental(res.rental);
      showToast(`Rental ${res.rental.rental_code} created!`);
      loadData();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (createdRental) {
    return (
      <div className="max-w-2xl mx-auto bg-white rounded-2xl border border-slate-200 p-8 shadow-sm space-y-6">
        <div className="flex items-center gap-3 text-emerald-600">
          <CheckCircle2 className="w-9 h-9" />
          <div>
            <h2 className="text-xl font-bold text-slate-900">Rental Transaction Saved</h2>
            <p className="text-sm text-slate-500">
              Inventory stock updated & booking rates locked in SQL database
            </p>
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-slate-900 text-white space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs uppercase tracking-wider text-slate-400">Rental Transaction ID</span>
            <span className="font-mono text-lg font-extrabold text-amber-400">
              {createdRental.rental_code}
            </span>
          </div>
          <div className="flex items-center justify-between text-sm">
            <span className="text-slate-300">Customer</span>
            <span className="font-semibold">
              {createdRental.customer_name} ({createdRental.customer_code})
            </span>
          </div>
          <div className="flex items-center justify-between text-sm">
            <span className="text-slate-300">Period</span>
            <span>
              {formatDate(createdRental.borrow_date)} → {formatDate(createdRental.expected_return_date)} (
              {createdRental.rental_days} days)
            </span>
          </div>
          <div className="border-t border-slate-700 pt-3 flex items-center justify-between">
            <span className="text-slate-300 text-sm">Total Rental Amount</span>
            <span className="text-2xl font-extrabold text-white tabular-nums">
              {formatCurrency(createdRental.total_amount, currency)}
            </span>
          </div>
          <div className="flex items-center justify-between text-xs text-slate-300">
            <span>Paid: {formatCurrency(createdRental.amount_paid, currency)}</span>
            <span>Balance: {formatCurrency(createdRental.outstanding_balance, currency)}</span>
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            onClick={() => {
              setCreatedRental(null);
              setCart([]);
              setNotes('');
              setPaymentOption('NONE');
              setPartialAmount('');
            }}
            className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-sm"
          >
            Create Another Rental
          </button>
          <button
            onClick={() => navigate('/admin/rentals')}
            className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-sm inline-flex items-center gap-1.5"
          >
            <span>View Active Rentals</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmitRental} className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Create New Rental</h2>
        <p className="text-sm text-slate-500">
          Select customer by unique ID, add hardware items, and verify automated rent calculation
        </p>
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Left: Customer + Dates + Item Selector */}
        <div className="lg:col-span-7 space-y-6">
          {/* 1. Customer Search */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-900 flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-amber-500 text-slate-950 text-xs font-extrabold inline-flex items-center justify-center">
                  1
                </span>
                Select Registered Customer
              </h3>
              <Link to="/admin/customers" className="text-xs font-semibold text-amber-600 hover:underline">
                + New Customer
              </Link>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={customerSearch}
                onChange={(e) => setCustomerSearch(e.target.value)}
                placeholder="Search by Customer ID (e.g. TT-C1001), name, or phone..."
                className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/30"
              />
            </div>

            {selectedCustomer ? (
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <img
                    src={selectedCustomer.profile_photo || '/assets/avatars/avatar-default.svg'}
                    alt={selectedCustomer.full_name}
                    className="w-11 h-11 rounded-full object-cover border border-amber-300"
                  />
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900 text-sm">{selectedCustomer.full_name}</span>
                      <span className="font-mono text-xs font-bold text-amber-800 bg-amber-200/70 px-2 py-0.5 rounded-full">
                        {selectedCustomer.customer_code}
                      </span>
                    </div>
                    <div className="text-xs text-slate-600">
                      {selectedCustomer.phone} • {selectedCustomer.email}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedCustomerId('')}
                  className="text-xs font-semibold text-slate-600 hover:text-slate-900 px-2.5 py-1 rounded-lg bg-white border border-slate-200"
                >
                  Change
                </button>
              </div>
            ) : (
              <div className="max-h-52 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-xl">
                {loading ? (
                  <div className="p-4 text-xs text-slate-400">Loading customers...</div>
                ) : filteredCustomers.length === 0 ? (
                  <div className="p-4 text-xs text-slate-500">No customers match that ID or name.</div>
                ) : (
                  filteredCustomers.map((c) => (
                    <button
                      type="button"
                      key={c.id}
                      onClick={() => setSelectedCustomerId(c.id)}
                      className="w-full px-4 py-2.5 flex items-center justify-between text-left hover:bg-slate-50 transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <img
                          src={c.profile_photo || '/assets/avatars/avatar-default.svg'}
                          alt={c.full_name}
                          className="w-8 h-8 rounded-full object-cover border border-slate-200"
                        />
                        <div>
                          <div className="text-sm font-semibold text-slate-900">{c.full_name}</div>
                          <div className="text-xs text-slate-500">{c.phone}</div>
                        </div>
                      </div>
                      <span className="font-mono text-xs font-bold text-amber-700">
                        {c.customer_code}
                      </span>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          {/* 2. Borrowing & Return Dates */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <h3 className="font-bold text-slate-900 flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-amber-500 text-slate-950 text-xs font-extrabold inline-flex items-center justify-center">
                2
              </span>
              Rental Dates & Duration
            </h3>

            <div className="grid sm:grid-cols-3 gap-4 items-end">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Borrowing Date *
                </label>
                <input
                  type="date"
                  required
                  value={borrowDate}
                  onChange={(e) => setBorrowDate(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Expected Return Date *
                </label>
                <input
                  type="date"
                  required
                  min={borrowDate}
                  value={expectedReturnDate}
                  onChange={(e) => setExpectedReturnDate(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div className="p-2.5 rounded-xl bg-slate-900 text-white flex items-center justify-between">
                <span className="text-xs text-slate-300 flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-amber-400" />
                  Duration
                </span>
                <span className="font-extrabold text-base tabular-nums text-amber-400">
                  {rentalDays > 0 ? `${rentalDays} day(s)` : 'Invalid'}
                </span>
              </div>
            </div>
            {rentalDays > 0 && borrowDate === expectedReturnDate && (
              <p className="text-xs text-slate-500">Same-day rental is billed as a minimum of 1 day.</p>
            )}
          </div>

          {/* 3. Select Hardware Items */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h3 className="font-bold text-slate-900 flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-amber-500 text-slate-950 text-xs font-extrabold inline-flex items-center justify-center">
                  3
                </span>
                Select Hardware Equipment
              </h3>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={itemSearch}
                  onChange={(e) => setItemSearch(e.target.value)}
                  placeholder="Filter tools..."
                  className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3 max-h-96 overflow-y-auto pr-1">
              {availableItems.map((item) => {
                const inCart = cart.find((c) => c.item_id === item.id);
                const disabled = item.status !== 'AVAILABLE' || item.available_quantity < 1;
                return (
                  <div
                    key={item.id}
                    className={`p-3 rounded-xl border transition-all flex items-center justify-between gap-3 ${
                      inCart
                        ? 'border-amber-400 bg-amber-50/50'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    } ${disabled ? 'opacity-55' : ''}`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={item.photo_url || '/assets/items/default-tool.svg'}
                        alt={item.name}
                        className="w-12 h-10 rounded-lg object-cover bg-slate-900 shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="font-semibold text-sm text-slate-900 truncate">{item.name}</div>
                        <div className="text-xs text-slate-500">
                          <span className="font-bold text-slate-800">
                            {formatCurrency(item.daily_rate, currency)}/day
                          </span>{' '}
                          • {item.available_quantity} ready
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => addItemToCart(item)}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 text-white text-xs font-semibold shrink-0 inline-flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      {inCart ? `(${inCart.quantity})` : 'Add'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Automatic Rent Calculation Summary & Checkout */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 sticky top-20 space-y-5 shadow-xs">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
            <Calculator className="w-5 h-5 text-amber-500" />
            <div>
              <h3 className="font-bold text-slate-900">Automatic Rent Calculation</h3>
              <p className="text-xs text-slate-500">Formula: Daily Rate × Rental Days × Quantity</p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 text-xs bg-slate-50 p-3 rounded-xl border border-slate-200">
            <div>
              <div className="text-slate-400">Borrow Date</div>
              <div className="font-semibold text-slate-800 mt-0.5">{formatDate(borrowDate)}</div>
            </div>
            <div>
              <div className="text-slate-400">Return Date</div>
              <div className="font-semibold text-slate-800 mt-0.5">{formatDate(expectedReturnDate)}</div>
            </div>
            <div>
              <div className="text-slate-400">Rental Days</div>
              <div className="font-bold text-amber-700 mt-0.5 tabular-nums">
                {rentalDays > 0 ? `${rentalDays} day(s)` : '—'}
              </div>
            </div>
          </div>

          {cartDetails.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-400 border-2 border-dashed border-slate-200 rounded-xl">
              <Wrench className="w-7 h-7 mx-auto mb-2 opacity-40" />
              Add equipment from step 3 to calculate rent automatically
            </div>
          ) : (
            <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
              {cartDetails.map((row) => (
                <div
                  key={row.item_id}
                  className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-sm text-slate-900">{row.item.name}</span>
                    <button
                      type="button"
                      onClick={() => removeFromCart(row.item_id)}
                      className="text-rose-500 hover:text-rose-700 p-1"
                      title="Remove item"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="text-slate-500">Qty:</span>
                      <input
                        type="number"
                        min={1}
                        max={row.item.available_quantity}
                        value={row.quantity}
                        onChange={(e) => updateCartQty(row.item_id, e.target.value)}
                        className="w-16 px-2 py-1 rounded-lg border border-slate-300 bg-white text-center font-semibold tabular-nums"
                      />
                      <span className="text-slate-400">/ {row.item.available_quantity}</span>
                    </div>
                    <div className="text-right">
                      <div className="text-slate-500 tabular-nums">
                        {formatCurrency(row.dailyRate, currency)} × {Math.max(0, rentalDays)}d ×{' '}
                        {row.quantity}
                      </div>
                      <div className="font-bold text-slate-900 text-sm tabular-nums">
                        {formatCurrency(row.lineTotal, currency)}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Grand Total */}
          <div className="p-4 rounded-xl bg-slate-900 text-white flex items-center justify-between">
            <div>
              <div className="text-xs text-slate-400 uppercase tracking-wider">Total Rental Amount</div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                Rates locked at booking time
              </div>
            </div>
            <div className="text-2xl font-extrabold text-amber-400 tabular-nums">
              {formatCurrency(grandTotal, currency)}
            </div>
          </div>

          {/* Initial Payment Collection */}
          <div className="space-y-3 pt-1">
            <label className="block text-xs font-bold uppercase text-slate-600">
              Payment at Checkout (Optional)
            </label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { key: 'NONE', label: 'Pay Later (Unpaid)' },
                { key: 'PARTIAL', label: 'Partial Advance' },
                { key: 'FULL', label: 'Full Payment' },
              ].map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setPaymentOption(opt.key)}
                  className={`py-2 px-2 rounded-xl text-xs font-semibold border transition-colors ${
                    paymentOption === opt.key
                      ? 'bg-amber-50 border-amber-500 text-amber-900'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {paymentOption !== 'NONE' && (
              <div className="grid grid-cols-2 gap-3">
                {paymentOption === 'PARTIAL' ? (
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Amount Paid ({currency})
                    </label>
                    <input
                      type="number"
                      min="1"
                      max={grandTotal || undefined}
                      step="0.01"
                      required
                      value={partialAmount}
                      onChange={(e) => setPartialAmount(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm tabular-nums"
                    />
                  </div>
                ) : (
                  <div className="px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-col justify-center">
                    <span className="text-[10px] text-emerald-700 font-semibold uppercase">Paying Full</span>
                    <span className="text-sm font-bold text-emerald-800 tabular-nums">
                      {formatCurrency(grandTotal, currency)}
                    </span>
                  </div>
                )}

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Method
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    <option value="CASH">CASH</option>
                    <option value="UPI">UPI</option>
                    <option value="CARD">CARD</option>
                    <option value="BANK_TRANSFER">BANK TRANSFER</option>
                  </select>
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Notes</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Site address or special tool notes (optional)"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || !selectedCustomer || cartDetails.length === 0 || rentalDays < 1}
            className="w-full py-3.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-extrabold text-sm shadow-sm transition-colors disabled:opacity-50 inline-flex items-center justify-center gap-2"
          >
            <UserCheck className="w-4 h-4" />
            <span>{submitting ? 'Saving Rental Transaction...' : 'Confirm & Save Rental'}</span>
          </button>
        </div>
      </div>
    </form>
  );
}
