import { useEffect, useState } from 'react';
import { Store, Lock, Database, Save } from 'lucide-react';
import { apiFetch } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';

export function SettingsPage() {
  const [shopForm, setShopForm] = useState({
    shop_name: '',
    shop_phone: '',
    shop_email: '',
    shop_address: '',
    currency_symbol: '₹',
    late_fee_enabled: true,
    late_fee_mode: 'PER_DAY_PER_UNIT',
    late_fee_rate: 25,
  });
  const [dbInfo, setDbInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [savingShop, setSavingShop] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPwd, setSavingPwd] = useState(false);

  const { setSettings } = useAuth();
  const { showToast } = useToast();

  useEffect(() => {
    apiFetch('/admin/settings')
      .then((res) => {
        if (res.settings) {
          setShopForm({
            shop_name: res.settings.shop_name || '',
            shop_phone: res.settings.shop_phone || '',
            shop_email: res.settings.shop_email || '',
            shop_address: res.settings.shop_address || '',
            currency_symbol: res.settings.currency_symbol || '₹',
            late_fee_enabled: Boolean(res.settings.late_fee_enabled),
            late_fee_mode: res.settings.late_fee_mode || 'PER_DAY_PER_UNIT',
            late_fee_rate: res.settings.late_fee_rate ?? 25,
          });
        }
        setDbInfo(res.database_info);
      })
      .catch((err) => showToast(err.message, 'error'))
      .finally(() => setLoading(false));
  }, [showToast]);

  const handleSaveShop = async (e) => {
    e.preventDefault();
    setSavingShop(true);
    try {
      const res = await apiFetch('/admin/settings', {
        method: 'PUT',
        body: shopForm,
      });
      setSettings(res.settings);
      showToast(res.message);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSavingShop(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      showToast('New passwords do not match.', 'error');
      return;
    }
    setSavingPwd(true);
    try {
      const res = await apiFetch('/admin/settings/password', {
        method: 'PUT',
        body: { current_password: currentPassword, new_password: newPassword },
      });
      showToast(res.message);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSavingPwd(false);
    }
  };

  if (loading) {
    return <div className="p-8 text-sm text-slate-500">Loading settings...</div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Shop & System Settings</h2>
        <p className="text-sm text-slate-500">
          Configure hardware shop details, overdue late-fee calculation rate, admin security, and inspect MySQL schema
        </p>
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Shop & Late Fee Config */}
        <form
          onSubmit={handleSaveShop}
          className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 space-y-5"
        >
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
            <Store className="w-5 h-5 text-amber-500" />
            <h3 className="font-bold text-slate-900">Shop Profile & Late-Fee Policy</h3>
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Shop Name *</label>
              <input
                type="text"
                required
                value={shopForm.shop_name}
                onChange={(e) => setShopForm({ ...shopForm, shop_name: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Currency Symbol</label>
              <input
                type="text"
                required
                value={shopForm.currency_symbol}
                onChange={(e) => setShopForm({ ...shopForm, currency_symbol: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Shop Phone</label>
              <input
                type="text"
                value={shopForm.shop_phone}
                onChange={(e) => setShopForm({ ...shopForm, shop_phone: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Shop Email</label>
              <input
                type="email"
                value={shopForm.shop_email}
                onChange={(e) => setShopForm({ ...shopForm, shop_email: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Shop Address</label>
            <textarea
              rows={2}
              value={shopForm.shop_address}
              onChange={(e) => setShopForm({ ...shopForm, shop_address: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>

          <div className="p-4 rounded-xl bg-amber-50/60 border border-amber-200 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="font-bold text-sm text-slate-900">Automatic Overdue Late Fees</div>
                <div className="text-xs text-slate-600">
                  Applied automatically when an item is returned after Expected Return Date
                </div>
              </div>
              <input
                type="checkbox"
                checked={shopForm.late_fee_enabled}
                onChange={(e) => setShopForm({ ...shopForm, late_fee_enabled: e.target.checked })}
                className="w-5 h-5 accent-amber-500 rounded cursor-pointer"
              />
            </div>

            {shopForm.late_fee_enabled && (
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Calculation Mode
                  </label>
                  <select
                    value={shopForm.late_fee_mode}
                    onChange={(e) => setShopForm({ ...shopForm, late_fee_mode: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    <option value="PER_DAY_PER_UNIT">Fixed Amount / Overdue Day / Unit</option>
                    <option value="PERCENT_OF_DAILY_RATE">% of Daily Rate / Overdue Day / Unit</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {shopForm.late_fee_mode === 'PERCENT_OF_DAILY_RATE'
                      ? 'Rate (%)'
                      : `Rate (${shopForm.currency_symbol})`}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={shopForm.late_fee_rate}
                    onChange={(e) => setShopForm({ ...shopForm, late_fee_rate: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white tabular-nums"
                  />
                </div>
              </div>
            )}
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingShop}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-sm"
            >
              <Save className="w-4 h-4" />
              {savingShop ? 'Saving...' : 'Save Settings'}
            </button>
          </div>
        </form>

        {/* Admin Password Update */}
        <form
          onSubmit={handleChangePassword}
          className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 space-y-4"
        >
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
            <Lock className="w-5 h-5 text-slate-700" />
            <h3 className="font-bold text-slate-900">Change Owner Password</h3>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Current Password *</label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">New Password *</label>
            <input
              type="password"
              required
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Confirm New Password *
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={savingPwd}
            className="w-full py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold"
          >
            {savingPwd ? 'Updating...' : 'Update Password'}
          </button>
        </form>
      </div>

      {/* Live MySQL Relational Inspector */}
      {dbInfo && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <Database className="w-5 h-5 text-sky-500" />
              <h3 className="font-bold text-slate-900">Live MySQL Database Inspector</h3>
            </div>
            <div className="text-xs font-mono text-slate-600 bg-slate-100 px-3 py-1 rounded-full">
              MySQL {dbInfo.mysql_version} • Schema: {dbInfo.database_name}
            </div>
          </div>

          <div className="grid lg:grid-cols-2 gap-6">
            <div>
              <h4 className="text-xs font-bold uppercase text-slate-500 mb-2">Relational Base Tables</h4>
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-2.5">Table Name</th>
                      <th className="px-4 py-2.5 text-right">Approx Rows</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono">
                    {dbInfo.tables.map((t) => (
                      <tr key={t.table_name}>
                        <td className="px-4 py-2 font-semibold text-slate-800">{t.table_name}</td>
                        <td className="px-4 py-2 text-right text-slate-600">{t.table_rows}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div>
              <h4 className="text-xs font-bold uppercase text-slate-500 mb-2">
                Active Foreign Key Constraints (Referential Integrity)
              </h4>
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-2.5">Child Table.Column</th>
                      <th className="px-4 py-2.5">References</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono">
                    {dbInfo.foreign_keys.map((fk) => (
                      <tr key={fk.constraint_name}>
                        <td className="px-4 py-2 text-slate-800">
                          {fk.table_name}.{fk.column_name}
                        </td>
                        <td className="px-4 py-2 text-amber-700 font-semibold">
                          → {fk.referenced_table_name}.{fk.referenced_column_name}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
