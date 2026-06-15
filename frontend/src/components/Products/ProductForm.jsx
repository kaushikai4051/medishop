import { useState, useEffect } from 'react';
import { toast } from 'react-hot-toast';
import api from '../../services/api';

const defaultForm = {
  name: '', generic_name: '', category_id: '', supplier_id: '',
  unit: 'piece', pack_size: 1, sku: '', hsn_code: '',
  gst_percent: 0, reorder_level: 10, reorder_quantity: 50,
  sale_price: '', is_active: true,
};

export default function ProductForm({ product, categories, onSuccess, onCancel }) {
  const [form, setForm] = useState(product ? { ...product } : { ...defaultForm });
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [formErrors, setFormErrors] = useState([]);

  useEffect(() => {
    api.get('/suppliers?active=true').then((r) => setSuppliers(r.data));
  }, []);

  useEffect(() => {
    if (categories.length > 0 && !form.category_id) {
      setForm((f) => ({ ...f, category_id: categories[0].id }));
    }
  }, [categories]);

  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormErrors([]);
    setLoading(true);
    try {
      if (product) {
        await api.put(`/products/${product.id}`, form);
        toast.success('Product updated');
      } else {
        await api.post('/products', form);
        toast.success('Product created');
      }
      onSuccess();
    } catch (err) {
      const data = err.response?.data;
      if (data?.errors?.length) {
        setFormErrors(data.errors);
      } else {
        setFormErrors([data?.message || 'Save failed']);
      }
    } finally {
      setLoading(false);
    }
  };

  const field = (label, children) => (
    <div>
      <label className="block text-xs font-medium text-slate-600 mb-1">{label}</label>
      {children}
    </div>
  );

  const input = (fieldName, type = 'text', extra = {}) => (
    <input
      type={type}
      value={form[fieldName]}
      onChange={set(fieldName)}
      className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
      {...extra}
    />
  );

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        {field('Product Name *', input('name', 'text', { required: true }))}
        {field('Generic Name', input('generic_name'))}
      </div>

      <div className="grid grid-cols-2 gap-4">
        {field('Category *',
          <select value={form.category_id} onChange={set('category_id')} required className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        )}
        {field('Default Supplier',
          <select value={form.supplier_id || ''} onChange={set('supplier_id')} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
            <option value="">— None —</option>
            {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        )}
      </div>

      <div className="grid grid-cols-3 gap-4">
        {field('Unit', input('unit', 'text', { placeholder: 'piece / strip / bottle' }))}
        {field('Pack Size', input('pack_size', 'number', { min: 1 }))}
        {field('SKU', input('sku', 'text', { placeholder: 'Auto-generated if blank' }))}
      </div>

      <div className="grid grid-cols-3 gap-4">
        {field('Sale Price (₹) *', input('sale_price', 'number', { min: 0, step: '0.01', required: true }))}
        {field('GST %', input('gst_percent', 'number', { min: 0, max: 100, step: '0.01' }))}
        {field('HSN Code', input('hsn_code'))}
      </div>

      <div className="grid grid-cols-2 gap-4">
        {field('Reorder Level (units)', input('reorder_level', 'number', { min: 0 }))}
        {field('Reorder Quantity (units)', input('reorder_quantity', 'number', { min: 0 }))}
      </div>

      {formErrors.length > 0 && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3">
          <p className="text-sm font-medium text-red-700 mb-1">Please fix the following:</p>
          <ul className="list-disc list-inside space-y-0.5">
            {formErrors.map((msg, i) => (
              <li key={i} className="text-sm text-red-600">{msg}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex gap-3 justify-end pt-2">
        <button type="button" onClick={onCancel} className="px-4 py-2 text-sm border border-slate-300 rounded-lg hover:bg-slate-50">Cancel</button>
        <button type="submit" disabled={loading} className="px-4 py-2 text-sm bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white rounded-lg transition-colors">
          {loading ? 'Saving…' : product ? 'Update' : 'Create'}
        </button>
      </div>
    </form>
  );
}
