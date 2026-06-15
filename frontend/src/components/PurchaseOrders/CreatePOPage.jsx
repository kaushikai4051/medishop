import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiPlus, FiTrash2, FiArrowLeft } from 'react-icons/fi';
import { toast } from 'react-hot-toast';
import api from '../../services/api';
import { formatCurrency } from '../../utils/formatters';

export default function CreatePOPage() {
  const navigate = useNavigate();
  const [suppliers, setSuppliers] = useState([]);
  const [products, setProducts] = useState([]);
  const [form, setForm] = useState({
    supplier_id: '',
    order_date: new Date().toISOString().slice(0, 10),
    expected_delivery_date: '',
    notes: '',
  });
  const [items, setItems] = useState([{ product_id: '', quantity_ordered: 1, unit_cost: '' }]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api.get('/suppliers?active=true').then((r) => setSuppliers(r.data));
    api.get('/products?active=true&limit=200').then((r) => setProducts(r.data.data));
  }, []);

  const setFormField = (f) => (e) => setForm((p) => ({ ...p, [f]: e.target.value }));

  const addItem = () => setItems((p) => [...p, { product_id: '', quantity_ordered: 1, unit_cost: '' }]);
  const removeItem = (i) => setItems((p) => p.filter((_, idx) => idx !== i));
  const updateItem = (i, f, v) => setItems((p) => p.map((item, idx) => idx === i ? { ...item, [f]: v } : item));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.supplier_id) { toast.error('Select a supplier'); return; }
    if (items.some((i) => !i.product_id)) { toast.error('Select a product for all items'); return; }
    setLoading(true);
    try {
      const res = await api.post('/purchase-orders', {
        ...form,
        items: items.map((i) => ({
          product_id: parseInt(i.product_id),
          quantity_ordered: parseInt(i.quantity_ordered),
          unit_cost: parseFloat(i.unit_cost) || 0,
        })),
      });
      toast.success(`PO ${res.data.order_number} created`);
      navigate(`/purchase-orders/${res.data.id}`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create PO');
    } finally { setLoading(false); }
  };

  return (
    <div className="space-y-5 max-w-3xl">
      <div className="flex items-center gap-3">
        <button onClick={() => navigate('/purchase-orders')} className="text-slate-400 hover:text-slate-600"><FiArrowLeft size={20} /></button>
        <h1 className="text-xl font-bold text-slate-800">New Purchase Order</h1>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <h2 className="text-sm font-semibold text-slate-700">Order Details</h2>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Supplier *</label>
              <select value={form.supplier_id} onChange={setFormField('supplier_id')} required className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
                <option value="">Select supplier…</option>
                {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Order Date *</label>
              <input type="date" value={form.order_date} onChange={setFormField('order_date')} required className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Expected Delivery</label>
              <input type="date" value={form.expected_delivery_date} onChange={setFormField('expected_delivery_date')} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Notes</label>
            <textarea value={form.notes} onChange={setFormField('notes')} rows={2} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-700">Items</h2>
            <button type="button" onClick={addItem} className="text-xs flex items-center gap-1 text-blue-600 hover:text-blue-700">
              <FiPlus size={13} /> Add Item
            </button>
          </div>
          <div className="space-y-2">
            {items.map((item, idx) => (
              <div key={idx} className="flex gap-3 items-end">
                <div className="flex-1">
                  {idx === 0 && <label className="block text-xs font-medium text-slate-600 mb-1">Product</label>}
                  <select
                    value={item.product_id}
                    onChange={(e) => updateItem(idx, 'product_id', e.target.value)}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">Select product…</option>
                    {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                </div>
                <div className="w-24">
                  {idx === 0 && <label className="block text-xs font-medium text-slate-600 mb-1">Qty</label>}
                  <input type="number" min="1" value={item.quantity_ordered} onChange={(e) => updateItem(idx, 'quantity_ordered', e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                </div>
                <div className="w-28">
                  {idx === 0 && <label className="block text-xs font-medium text-slate-600 mb-1">Unit Cost (₹)</label>}
                  <input type="number" min="0" step="0.01" value={item.unit_cost} onChange={(e) => updateItem(idx, 'unit_cost', e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                </div>
                <button type="button" onClick={() => removeItem(idx)} className="text-slate-400 hover:text-red-500 pb-2">
                  <FiTrash2 size={15} />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="flex gap-3 justify-end">
          <button type="button" onClick={() => navigate('/purchase-orders')} className="px-4 py-2 text-sm border border-slate-300 rounded-lg hover:bg-slate-50">Cancel</button>
          <button type="submit" disabled={loading} className="px-6 py-2 text-sm bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white rounded-lg">
            {loading ? 'Creating…' : 'Create Purchase Order'}
          </button>
        </div>
      </form>
    </div>
  );
}
