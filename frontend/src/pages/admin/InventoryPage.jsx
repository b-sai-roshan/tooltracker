import { useCallback, useEffect, useState } from 'react';
import {
  Search,
  Plus,
  Edit3,
  Trash2,
  Tags,
  Upload,
  Package,
} from 'lucide-react';
import { apiFetch } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { formatCurrency } from '../../utils/format.js';
import { StatusBadge } from '../../components/StatusBadge.jsx';
import { Modal } from '../../components/Modal.jsx';
import { ConfirmDialog } from '../../components/ConfirmDialog.jsx';

const EMPTY_ITEM = {
  name: '',
  category_id: '',
  description: '',
  total_quantity: 1,
  available_quantity: '',
  daily_rate: '',
  status: 'AVAILABLE',
};

export function InventoryPage() {
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);

  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [itemForm, setItemForm] = useState(EMPTY_ITEM);
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState(null);
  const [savingItem, setSavingItem] = useState(false);

  const [catModalOpen, setCatModalOpen] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');
  const [savingCat, setSavingCat] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const { settings } = useAuth();
  const { showToast } = useToast();
  const currency = settings?.currency_symbol || '₹';

  const loadCategories = useCallback(async () => {
    try {
      const data = await apiFetch('/admin/categories');
      setCategories(data.categories);
    } catch (err) {
      showToast(err.message, 'error');
    }
  }, [showToast]);

  const loadItems = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (categoryFilter) params.set('category_id', categoryFilter);
      if (statusFilter) params.set('status', statusFilter);
      const data = await apiFetch(`/admin/items?${params.toString()}`);
      setItems(data.items);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [search, categoryFilter, statusFilter, showToast]);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  useEffect(() => {
    const t = setTimeout(loadItems, 200);
    return () => clearTimeout(t);
  }, [loadItems]);

  const openAddItem = () => {
    setEditingItem(null);
    setItemForm({
      ...EMPTY_ITEM,
      category_id: categories[0]?.id || '',
    });
    setPhotoFile(null);
    setPhotoPreview(null);
    setItemModalOpen(true);
  };

  const openEditItem = (item) => {
    setEditingItem(item);
    setItemForm({
      name: item.name,
      category_id: item.category_id,
      description: item.description || '',
      total_quantity: item.total_quantity,
      available_quantity: item.available_quantity,
      daily_rate: item.daily_rate,
      status: item.status,
    });
    setPhotoFile(null);
    setPhotoPreview(item.photo_url);
    setItemModalOpen(true);
  };

  const handleSaveItem = async (e) => {
    e.preventDefault();
    setSavingItem(true);
    try {
      const fd = new FormData();
      fd.append('name', itemForm.name);
      fd.append('category_id', itemForm.category_id);
      fd.append('description', itemForm.description);
      fd.append('total_quantity', itemForm.total_quantity);
      if (itemForm.available_quantity !== '') {
        fd.append('available_quantity', itemForm.available_quantity);
      }
      fd.append('daily_rate', itemForm.daily_rate);
      fd.append('status', itemForm.status);
      if (photoFile) fd.append('photo', photoFile);

      if (editingItem) {
        await apiFetch(`/admin/items/${editingItem.id}`, { method: 'PUT', body: fd });
        showToast('Hardware item updated.');
      } else {
        await apiFetch('/admin/items', { method: 'POST', body: fd });
        showToast('Hardware item added to inventory.');
      }
      setItemModalOpen(false);
      loadItems();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSavingItem(false);
    }
  };

  const handleDeleteItem = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiFetch(`/admin/items/${deleteTarget.id}`, { method: 'DELETE' });
      showToast('Hardware item deleted.');
      setDeleteTarget(null);
      loadItems();
    } catch (err) {
      showToast(err.message, 'error');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const handleAddCategory = async (e) => {
    e.preventDefault();
    setSavingCat(true);
    try {
      await apiFetch('/admin/categories', {
        method: 'POST',
        body: { name: newCatName, description: newCatDesc },
      });
      setNewCatName('');
      setNewCatDesc('');
      showToast('Category added.');
      loadCategories();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSavingCat(false);
    }
  };

  const handleDeleteCategory = async (catId) => {
    try {
      await apiFetch(`/admin/categories/${catId}`, { method: 'DELETE' });
      showToast('Category deleted.');
      loadCategories();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Hardware Inventory</h2>
          <p className="text-sm text-slate-500">
            Manage equipment stock, categories, photographs, and daily rental rates
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            onClick={() => setCatModalOpen(true)}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-sm font-semibold text-slate-700"
          >
            <Tags className="w-4 h-4 text-amber-500" />
            Categories ({categories.length})
          </button>
          <button
            onClick={openAddItem}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-sm font-bold shadow-xs"
          >
            <Plus className="w-4 h-4" />
            Add Equipment
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by item ID, name, category, or description..."
            className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/30"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="px-3.5 py-2 rounded-xl border border-slate-200 text-sm bg-white"
        >
          <option value="">All Categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3.5 py-2 rounded-xl border border-slate-200 text-sm bg-white"
        >
          <option value="">All Statuses</option>
          <option value="AVAILABLE">AVAILABLE</option>
          <option value="OUT_OF_STOCK">OUT OF STOCK</option>
          <option value="MAINTENANCE">MAINTENANCE</option>
          <option value="RETIRED">RETIRED</option>
        </select>
      </div>

      {/* Inventory Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-6 py-3.5">Item</th>
                <th className="px-6 py-3.5">Category</th>
                <th className="px-6 py-3.5 text-right">Daily Rate</th>
                <th className="px-6 py-3.5 text-center">Available / Total</th>
                <th className="px-6 py-3.5">Status</th>
                <th className="px-6 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-6 py-10 text-center text-slate-400">
                    Loading inventory...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-10 text-center text-slate-500">
                    No hardware items found.
                  </td>
                </tr>
              ) : (
                items.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="px-6 py-3.5">
                      <div className="flex items-center gap-3.5">
                        <img
                          src={item.photo_url || '/assets/items/default-tool.svg'}
                          alt={item.name}
                          className="w-14 h-11 rounded-xl object-cover border border-slate-200 bg-slate-900 shrink-0"
                        />
                        <div className="min-w-0 max-w-xs">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[11px] font-bold text-amber-700">
                              {item.item_code}
                            </span>
                            <span className="font-semibold text-slate-900 truncate">{item.name}</span>
                          </div>
                          <p className="text-xs text-slate-500 truncate mt-0.5">
                            {item.description || '—'}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-3.5 text-slate-700 font-medium">{item.category_name}</td>
                    <td className="px-6 py-3.5 text-right font-bold text-slate-900 tabular-nums">
                      {formatCurrency(item.daily_rate, currency)}
                    </td>
                    <td className="px-6 py-3.5 text-center tabular-nums">
                      <span
                        className={`font-bold ${
                          item.available_quantity === 0 ? 'text-rose-600' : 'text-emerald-600'
                        }`}
                      >
                        {item.available_quantity}
                      </span>
                      <span className="text-slate-400"> / {item.total_quantity}</span>
                      {item.currently_rented_qty > 0 && (
                        <div className="text-[11px] text-amber-600 font-medium">
                          {item.currently_rented_qty} rented out
                        </div>
                      )}
                    </td>
                    <td className="px-6 py-3.5">
                      <StatusBadge status={item.status} />
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          onClick={() => openEditItem(item)}
                          className="p-2 rounded-lg text-sky-600 hover:bg-sky-50"
                          title="Edit Item & Price"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setDeleteTarget(item)}
                          className="p-2 rounded-lg text-rose-500 hover:bg-rose-50"
                          title="Delete Item"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Item Modal */}
      <Modal
        open={itemModalOpen}
        onClose={() => setItemModalOpen(false)}
        title={editingItem ? `Edit ${editingItem.name} (${editingItem.item_code})` : 'Add New Hardware Item'}
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSaveItem} className="space-y-4">
          <div className="flex items-center gap-4">
            <div className="w-24 h-18 rounded-xl bg-slate-900 border border-slate-200 overflow-hidden flex items-center justify-center shrink-0">
              {photoPreview ? (
                <img src={photoPreview} alt="Preview" className="w-full h-full object-cover" />
              ) : (
                <Package className="w-7 h-7 text-slate-400" />
              )}
            </div>
            <div className="flex-1">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Equipment Photograph
              </label>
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

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Item Name *</label>
              <input
                type="text"
                required
                value={itemForm.name}
                onChange={(e) => setItemForm({ ...itemForm, name: e.target.value })}
                placeholder="e.g. Drilling Machine"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Category *</label>
              <select
                required
                value={itemForm.category_id}
                onChange={(e) => setItemForm({ ...itemForm, category_id: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white"
              >
                <option value="">Select Category</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
            <textarea
              rows={2}
              value={itemForm.description}
              onChange={(e) => setItemForm({ ...itemForm, description: e.target.value })}
              placeholder="Power rating, size, included accessories..."
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>

          <div className="grid sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Daily Rate ({currency}) *
              </label>
              <input
                type="number"
                required
                min="0"
                step="0.01"
                value={itemForm.daily_rate}
                onChange={(e) => setItemForm({ ...itemForm, daily_rate: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Total Qty *</label>
              <input
                type="number"
                required
                min={editingItem?.currently_rented_qty || 0}
                step="1"
                value={itemForm.total_quantity}
                onChange={(e) => {
                  const val = e.target.value;
                  setItemForm((prev) => ({
                    ...prev,
                    total_quantity: val,
                    available_quantity: editingItem ? '' : val,
                  }));
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Available Qty
              </label>
              <input
                type="number"
                min="0"
                step="1"
                value={itemForm.available_quantity}
                onChange={(e) => setItemForm({ ...itemForm, available_quantity: e.target.value })}
                placeholder="Auto"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Status *</label>
              <select
                value={itemForm.status}
                onChange={(e) => setItemForm({ ...itemForm, status: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
              >
                <option value="AVAILABLE">AVAILABLE</option>
                <option value="OUT_OF_STOCK">OUT OF STOCK</option>
                <option value="MAINTENANCE">MAINTENANCE</option>
                <option value="RETIRED">RETIRED</option>
              </select>
            </div>
          </div>

          {editingItem && (
            <p className="text-xs text-slate-500">
              Currently rented out: <strong>{editingItem.currently_rented_qty}</strong> unit(s).
              Leave Available Qty blank to auto-calculate (Total − Rented). Updating daily rate only
              applies to future rentals; historical rentals preserve their booking rate.
            </p>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setItemModalOpen(false)}
              className="px-4 py-2 rounded-xl bg-slate-100 text-sm font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingItem}
              className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-sm font-bold disabled:opacity-60"
            >
              {savingItem ? 'Saving...' : editingItem ? 'Update Item' : 'Add Item'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Manage Categories Modal */}
      <Modal
        open={catModalOpen}
        onClose={() => setCatModalOpen(false)}
        title="Equipment Categories"
        subtitle="Categorize shop hardware (protected by FK RESTRICT if items exist)"
      >
        <div className="space-y-5">
          <form onSubmit={handleAddCategory} className="space-y-3 p-4 rounded-xl bg-slate-50 border border-slate-200">
            <div className="text-xs font-bold uppercase text-slate-600">Add New Category</div>
            <input
              type="text"
              required
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              placeholder="Category name (e.g. Safety Gear)"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
            />
            <input
              type="text"
              value={newCatDesc}
              onChange={(e) => setNewCatDesc(e.target.value)}
              placeholder="Short description (optional)"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
            />
            <button
              type="submit"
              disabled={savingCat}
              className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
            >
              {savingCat ? 'Adding...' : 'Add Category'}
            </button>
          </form>

          <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
            {categories.map((cat) => (
              <div key={cat.id} className="px-4 py-3 flex items-center justify-between gap-3 bg-white">
                <div>
                  <div className="font-semibold text-sm text-slate-900">{cat.name}</div>
                  <div className="text-xs text-slate-500">
                    {cat.item_count} item(s) {cat.description ? `• ${cat.description}` : ''}
                  </div>
                </div>
                <button
                  onClick={() => handleDeleteCategory(cat.id)}
                  className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50"
                  title="Delete category"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteItem}
        loading={deleting}
        title="Delete Hardware Item"
        message={
          deleteTarget
            ? `Delete "${deleteTarget.name}" (${deleteTarget.item_code})? Items referenced in rental history cannot be deleted due to foreign key integrity (mark as RETIRED instead).`
            : ''
        }
      />
    </div>
  );
}
