import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Hammer,
  UserPlus,
  LogIn,
  ShieldCheck,
  Search,
  Copy,
  Check,
  ArrowRight,
  Upload,
  Phone,
  MapPin,
  Package,
  Sparkles,
} from 'lucide-react';
import { apiFetch } from '../api/client.js';
import { formatCurrency } from '../utils/format.js';
import { useToast } from '../context/ToastContext.jsx';
import { StatusBadge } from '../components/StatusBadge.jsx';

export function LandingPage() {
  const [mode, setMode] = useState('signup'); // 'signup' | 'signin'
  const [catalog, setCatalog] = useState({ settings: null, categories: [], items: [] });
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');

  // Sign Up state
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState(null);
  const [submittingSignup, setSubmittingSignup] = useState(false);
  const [registeredCustomer, setRegisteredCustomer] = useState(null);
  const [copiedId, setCopiedId] = useState(false);

  // Sign In state
  const [customerIdInput, setCustomerIdInput] = useState('');
  const [submittingSignin, setSubmittingSignin] = useState(false);

  const { showToast } = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    apiFetch('/public/catalog')
      .then((data) => setCatalog(data))
      .catch(() => {
        // Handled silently on initial load
      });
  }, []);

  const handlePhotoChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoFile(file);
    const reader = new FileReader();
    reader.onload = () => setPhotoPreview(reader.result);
    reader.readAsDataURL(file);
  };

  const handleSignUp = async (e) => {
    e.preventDefault();
    setSubmittingSignup(true);
    try {
      const formData = new FormData();
      formData.append('full_name', fullName);
      formData.append('email', email);
      formData.append('phone', phone);
      formData.append('address', address);
      if (photoFile) {
        formData.append('profile_photo', photoFile);
      }

      const data = await apiFetch('/public/customers/signup', {
        method: 'POST',
        body: formData,
      });

      setRegisteredCustomer(data.customer);
      sessionStorage.setItem('tooltrack_customer_code', data.customer.customer_code);
      showToast(`Registered! Your unique Customer ID is ${data.customer.customer_code}`);
      setFullName('');
      setEmail('');
      setPhone('');
      setAddress('');
      setPhotoFile(null);
      setPhotoPreview(null);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmittingSignup(false);
    }
  };

  const handleSignIn = async (e) => {
    e.preventDefault();
    const code = customerIdInput.trim();
    if (!code) {
      showToast('Please enter your unique Customer ID.', 'error');
      return;
    }
    setSubmittingSignin(true);
    try {
      const data = await apiFetch('/public/customers/signin', {
        method: 'POST',
        body: { customer_code: code },
      });
      sessionStorage.setItem('tooltrack_customer_code', data.customer.customer_code);
      showToast(`Welcome back, ${data.customer.full_name}!`);
      navigate('/customer');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmittingSignin(false);
    }
  };

  const copyCustomerCode = async (code) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 2000);
    } catch {
      // ignore
    }
  };

  const currency = catalog.settings?.currency_symbol || '₹';
  const filteredItems = catalog.items.filter((item) => {
    const matchesCat =
      selectedCategory === 'ALL' || String(item.category_id) === String(selectedCategory);
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      !q ||
      item.name.toLowerCase().includes(q) ||
      item.category_name.toLowerCase().includes(q) ||
      (item.description || '').toLowerCase().includes(q);
    return matchesCat && matchesSearch;
  });

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Top Navbar */}
      <header className="bg-slate-950 text-white border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center shadow-md">
              <Hammer className="w-5 h-5" />
            </div>
            <div>
              <div className="font-extrabold text-lg tracking-tight leading-none">TOOLTRACK</div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                {catalog.settings?.shop_name || 'Hardware Equipment Rental Shop'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4">
            {catalog.settings?.shop_phone && (
              <span className="hidden md:inline-flex items-center gap-1.5 text-xs text-slate-300">
                <Phone className="w-3.5 h-3.5 text-amber-400" />
                {catalog.settings.shop_phone}
              </span>
            )}
            <Link
              to="/admin/login"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200 transition-colors"
            >
              <ShieldCheck className="w-4 h-4 text-amber-400" />
              <span>Admin Portal</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero + Auth Dual Portal */}
      <section className="bg-slate-900 text-white relative overflow-hidden">
        <div
          className="absolute inset-0 opacity-15 pointer-events-none"
          style={{
            backgroundImage:
              'radial-gradient(circle at 20% 25%, #f59e0b 0%, transparent 45%), radial-gradient(circle at 85% 75%, #0ea5e9 0%, transparent 45%)',
          }}
        />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16 relative z-10 grid lg:grid-cols-12 gap-10 items-start">
          {/* Left Marketing & Shop Overview */}
          <div className="lg:col-span-6 space-y-6 pt-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-400/30 text-amber-300 text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Instant Customer ID • Real-Time SQL Inventory</span>
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-[1.12]">
              Industrial Hardware & Power Tools,{' '}
              <span className="text-amber-400">Ready to Rent Daily.</span>
            </h1>

            <p className="text-slate-300 text-base sm:text-lg leading-relaxed max-w-xl">
              Register once to get your unique Customer ID. Borrow drilling machines, cutters,
              electric motors, welding rigs, and grinders with transparent daily pricing.
            </p>

            <div className="grid grid-cols-3 gap-4 pt-2 max-w-lg">
              <div className="p-4 rounded-2xl bg-slate-800/70 border border-slate-700/70">
                <div className="text-2xl font-extrabold text-amber-400 tabular-nums">
                  {catalog.items.length}
                </div>
                <div className="text-xs text-slate-300 mt-1">Tool Models</div>
              </div>
              <div className="p-4 rounded-2xl bg-slate-800/70 border border-slate-700/70">
                <div className="text-2xl font-extrabold text-emerald-400 tabular-nums">
                  {catalog.items.reduce((acc, i) => acc + Number(i.available_quantity || 0), 0)}
                </div>
                <div className="text-xs text-slate-300 mt-1">Units Ready</div>
              </div>
              <div className="p-4 rounded-2xl bg-slate-800/70 border border-slate-700/70">
                <div className="text-2xl font-extrabold text-sky-400 tabular-nums">
                  {catalog.categories.length}
                </div>
                <div className="text-xs text-slate-300 mt-1">Categories</div>
              </div>
            </div>

            {catalog.settings?.shop_address && (
              <div className="flex items-start gap-2.5 text-xs text-slate-400 pt-2">
                <MapPin className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span>{catalog.settings.shop_address}</span>
              </div>
            )}
          </div>

          {/* Right Auth Card: New Customer Sign Up OR Existing Customer Sign In */}
          <div className="lg:col-span-6">
            <div className="bg-white text-slate-900 rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
              <div className="grid grid-cols-2 border-b border-slate-200 bg-slate-50">
                <button
                  type="button"
                  onClick={() => {
                    setMode('signup');
                    setRegisteredCustomer(null);
                  }}
                  className={`flex items-center justify-center gap-2 py-4 text-sm font-semibold transition-all border-b-2 ${
                    mode === 'signup'
                      ? 'border-amber-500 bg-white text-slate-900'
                      : 'border-transparent text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <UserPlus className="w-4 h-4" />
                  New Customer – Sign Up
                </button>
                <button
                  type="button"
                  onClick={() => setMode('signin')}
                  className={`flex items-center justify-center gap-2 py-4 text-sm font-semibold transition-all border-b-2 ${
                    mode === 'signin'
                      ? 'border-amber-500 bg-white text-slate-900'
                      : 'border-transparent text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <LogIn className="w-4 h-4" />
                  Existing Customer – Sign In
                </button>
              </div>

              <div className="p-6 sm:p-7">
                {mode === 'signup' && registeredCustomer ? (
                  <div className="space-y-5">
                    <div className="p-5 rounded-2xl bg-gradient-to-br from-slate-900 to-slate-800 text-white border border-slate-700 shadow-lg">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold uppercase tracking-wider text-amber-400">
                          Registration Confirmed
                        </span>
                        <span className="text-[11px] text-slate-300">Save Your ID</span>
                      </div>

                      <div className="flex items-center gap-4 mt-4">
                        <img
                          src={registeredCustomer.profile_photo || '/assets/avatars/avatar-default.svg'}
                          alt={registeredCustomer.full_name}
                          className="w-16 h-16 rounded-2xl object-cover border-2 border-amber-400 bg-slate-700"
                        />
                        <div>
                          <div className="text-lg font-bold">{registeredCustomer.full_name}</div>
                          <div className="text-xs text-slate-300">{registeredCustomer.email}</div>
                          <div className="text-xs text-slate-300">{registeredCustomer.phone}</div>
                        </div>
                      </div>

                      <div className="mt-5 p-3.5 rounded-xl bg-slate-950/70 border border-slate-700 flex items-center justify-between gap-3">
                        <div>
                          <div className="text-[11px] uppercase tracking-wider text-slate-400">
                            Your Unique Customer ID
                          </div>
                          <div className="text-2xl font-mono font-extrabold text-amber-400 tracking-wide">
                            {registeredCustomer.customer_code}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => copyCustomerCode(registeredCustomer.customer_code)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white transition-colors"
                        >
                          {copiedId ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                          {copiedId ? 'Copied' : 'Copy ID'}
                        </button>
                      </div>
                    </div>

                    <p className="text-xs text-slate-600 leading-relaxed">
                      Share your Customer ID (<strong className="font-mono">{registeredCustomer.customer_code}</strong>) at
                      the shop counter to borrow hardware items, or use it to sign in anytime.
                    </p>

                    <div className="flex flex-col sm:flex-row gap-3">
                      <button
                        type="button"
                        onClick={() => navigate('/customer')}
                        className="flex-1 inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-semibold text-sm transition-colors"
                      >
                        <span>Open My Customer Portal</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setRegisteredCustomer(null)}
                        className="py-3 px-4 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium text-sm transition-colors"
                      >
                        Register Another
                      </button>
                    </div>
                  </div>
                ) : mode === 'signup' ? (
                  <form onSubmit={handleSignUp} className="space-y-4">
                    <div className="flex items-center gap-4">
                      <div className="relative w-16 h-16 rounded-2xl bg-slate-100 border border-slate-200 overflow-hidden shrink-0 flex items-center justify-center">
                        {photoPreview ? (
                          <img src={photoPreview} alt="Preview" className="w-full h-full object-cover" />
                        ) : (
                          <Upload className="w-6 h-6 text-slate-400" />
                        )}
                      </div>
                      <div className="flex-1">
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Profile Photo
                        </label>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handlePhotoChange}
                          className="block w-full text-xs text-slate-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-amber-50 file:text-amber-700 hover:file:bg-amber-100 cursor-pointer"
                        />
                      </div>
                    </div>

                    <div className="grid sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Full Name *
                        </label>
                        <input
                          type="text"
                          required
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="e.g. Amit Kulkarni"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Phone Number *
                        </label>
                        <input
                          type="tel"
                          required
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="+91 98765 43210"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Email Address *
                      </label>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="amit.kulkarni@example.com"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Address *
                      </label>
                      <textarea
                        required
                        rows={2}
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        placeholder="Street, Area, City, Pincode"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={submittingSignup}
                      className="w-full py-3 px-4 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-sm shadow-sm transition-colors disabled:opacity-60"
                    >
                      {submittingSignup ? 'Creating Customer ID...' : 'Generate My Unique Customer ID'}
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleSignIn} className="space-y-5 py-2">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Enter Your Unique Customer ID
                      </label>
                      <input
                        type="text"
                        required
                        value={customerIdInput}
                        onChange={(e) => setCustomerIdInput(e.target.value)}
                        placeholder="e.g. TT-C1001"
                        className="w-full px-4 py-3 rounded-xl border border-slate-300 font-mono text-base uppercase tracking-wider focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500"
                      />
                      <p className="text-xs text-slate-500 mt-2">
                        No password needed for customer lookup. View your borrowed equipment, return due dates,
                        and balance directly from the shop database.
                      </p>
                    </div>

                    <button
                      type="submit"
                      disabled={submittingSignin}
                      className="w-full py-3 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-sm shadow-sm transition-colors disabled:opacity-60 inline-flex items-center justify-center gap-2"
                    >
                      <span>{submittingSignin ? 'Retrieving Record...' : 'Sign In with Customer ID'}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Public Equipment Catalog Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 w-full flex-1">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-600 uppercase tracking-wider">
              <Package className="w-4 h-4" />
              <span>Live Shop Inventory</span>
            </div>
            <h2 className="text-2xl font-bold text-slate-900 mt-1">Available Hardware & Daily Rates</h2>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search equipment..."
                className="pl-9 pr-4 py-2 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500 w-full sm:w-64"
              />
            </div>

            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500"
            >
              <option value="ALL">All Categories</option>
              {catalog.categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {filteredItems.map((item) => (
            <div
              key={item.id}
              className="bg-white rounded-2xl border border-slate-200 overflow-hidden hover:shadow-md transition-shadow flex flex-col"
            >
              <div className="h-36 bg-slate-900 relative overflow-hidden">
                <img
                  src={item.photo_url || '/assets/items/default-tool.svg'}
                  alt={item.name}
                  className="w-full h-full object-cover"
                />
                <div className="absolute top-3 right-3">
                  <StatusBadge status={item.status} />
                </div>
              </div>
              <div className="p-4 flex-1 flex flex-col">
                <div className="text-[11px] font-semibold text-amber-600 uppercase tracking-wide">
                  {item.category_name}
                </div>
                <h3 className="font-bold text-slate-900 mt-0.5">{item.name}</h3>
                <p className="text-xs text-slate-500 mt-1 line-clamp-2 flex-1">
                  {item.description || 'Commercial grade rental equipment.'}
                </p>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                  <div>
                    <div className="text-lg font-extrabold text-slate-900 tabular-nums">
                      {formatCurrency(item.daily_rate, currency)}
                      <span className="text-xs font-normal text-slate-500"> / day</span>
                    </div>
                  </div>
                  <div className="text-xs font-medium text-slate-600 tabular-nums">
                    {item.available_quantity} / {item.total_quantity} ready
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      <footer className="bg-white border-t border-slate-200 py-5 px-4 text-center text-xs text-slate-500">
        TOOLTRACK Hardware Rental Management System • Relational MySQL + Express + React
      </footer>
    </div>
  );
}
