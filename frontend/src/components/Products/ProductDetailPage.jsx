import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { FiArrowLeft, FiPlus, FiEdit2 } from 'react-icons/fi';
import { toast } from 'react-hot-toast';
import api from '../../services/api';
import Badge from '../common/Badge';
import Modal from '../common/Modal';
import { formatCurrency, formatDate, expiryStatus, daysUntilExpiry } from '../../utils/formatters';

function AddBatchForm({ productId, onSuccess, onCancel }) {
  const [form, setForm] = useState({
    batch_number: '', expiry_date: '', manufacture_date: '',
    quantity_received: '', cost_price: '',
  });
  const [loading, setLoading] = useState(false);
  const set = (f) => (e) => setForm((prev) => ({ ...prev, [f]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post('/stock-receipts', {
        supplier_id: 1,
        received_date: new Date().toISOString().slice(0, 10),
        items: [{ product_id: productId, ...form, quantity_received: parseInt(form.quantity_received), cost_price: parseFloat(form.cost_price) }],
      });
      toast.success('Batch added');
      onSuccess();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to add batch');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Batch Number *</label>
          <input type="text" value={form.batch_number} onChange={set('batch_number')} required className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Expiry Date *</label>
          <input type="date" value={form.expiry_date} onChange={set('expiry_date')} required className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Qty Received *</label>
          <input type="number" min="1" value={form.quantity_received} onChange={set('quantity_received')} required className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Cost Price (₹)</label>
          <input type="number" min="0" step="0.01" value={form.cost_price} onChange={set('cost_price')} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
        </div>
      </div>
      <div className="flex gap-3 justify-end pt-2">
        <button type="button" onClick={onCancel} className="px-4 py-2 text-sm border border-slate-300 rounded-lg hover:bg-slate-50">Cancel</button>
        <button type="submit" disabled={loading} className="px-4 py-2 text-sm bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white rounded-lg">
          {loading ? 'Adding…' : 'Add Batch'}
        </button>
      </div>
    </form>
  );
}

function EditBatchForm({ batch, onSuccess, onCancel }) {
  const [form, setForm] = useState({
    batch_number: batch.batch_number,
    expiry_date: batch.expiry_date,
    manufacture_date: batch.manufacture_date || '',
    cost_price: batch.cost_price ?? '',
    quantity_received: batch.quantity_received,
    quantity_remaining: batch.quantity_remaining,
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const set = (f) => (e) => setForm((prev) => ({ ...prev, [f]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (parseInt(form.quantity_remaining) > parseInt(form.quantity_received)) {
      setError('Quantity remaining cannot exceed quantity received.');
      return;
    }
    if (parseInt(form.quantity_remaining) < 0) {
      setError('Quantity remaining cannot be negative.');
      return;
    }
    setLoading(true);
    try {
      await api.put(`/stock-batches/${batch.id}`, {
        ...form,
        quantity_received: parseInt(form.quantity_received),
        quantity_remaining: parseInt(form.quantity_remaining),
        cost_price: form.cost_price !== '' ? parseFloat(form.cost_price) : null,
      });
      toast.success('Batch updated');
      onSuccess();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update batch');
    } finally {
      setLoading(false);
    }
  };

  const inputCls = 'w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500';

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div className="col-span-2">
          <label className="block text-xs font-medium text-slate-600 mb-1">Batch Number *</label>
          <input type="text" value={form.batch_number} onChange={set('batch_number')} required className={inputCls} />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Expiry Date *</label>
          <input type="date" value={form.expiry_date} onChange={set('expiry_date')} required className={inputCls} />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Manufacture Date</label>
          <input type="date" value={form.manufacture_date} onChange={set('manufacture_date')} className={inputCls} />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Qty Received *</label>
          <input type="number" min="0" value={form.quantity_received} onChange={set('quantity_received')} required className={inputCls} />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Qty Remaining *</label>
          <input type="number" min="0" value={form.quantity_remaining} onChange={set('quantity_remaining')} required className={inputCls} />
          <p className="text-xs text-slate-400 mt-1">Dispensed: {parseInt(form.quantity_received || 0) - parseInt(form.quantity_remaining || 0)}</p>
        </div>
        <div className="col-span-2">
          <label className="block text-xs font-medium text-slate-600 mb-1">Cost Price (₹)</label>
          <input type="number" min="0" step="0.01" value={form.cost_price} onChange={set('cost_price')} className={inputCls} />
        </div>
      </div>

      {error && (
        <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{error}</p>
      )}

      <div className="flex gap-3 justify-end pt-1">
        <button type="button" onClick={onCancel} className="px-4 py-2 text-sm border border-slate-300 rounded-lg hover:bg-slate-50">Cancel</button>
        <button type="submit" disabled={loading} className="px-4 py-2 text-sm bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white rounded-lg">
          {loading ? 'Saving…' : 'Save Changes'}
        </button>
      </div>
    </form>
  );
}

export default function ProductDetailPage() {
  const { id } = useParams();
  const [product, setProduct] = useState(null);
  const [batches, setBatches] = useState([]);
  const [showAddBatch, setShowAddBatch] = useState(false);
  const [editingBatch, setEditingBatch] = useState(null);

  const load = async () => {
    const [pRes, bRes] = await Promise.all([
      api.get(`/products/${id}`),
      api.get(`/products/${id}/batches`),
    ]);
    setProduct(pRes.data);
    setBatches(bRes.data);
  };

  useEffect(() => { load(); }, [id]);

  if (!product) return <div className="text-slate-400 text-sm">Loading…</div>;

  const expiryBadge = (date) => {
    const status = expiryStatus(date);
    const days = daysUntilExpiry(date);
    const variants = { expired: 'red', critical: 'orange', warning: 'yellow', ok: 'green' };
    const labels = { expired: 'Expired', critical: `${days}d left`, warning: `${days}d left`, ok: formatDate(date) };
    return <Badge variant={variants[status]}>{labels[status]}</Badge>;
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <Link to="/products" className="text-slate-400 hover:text-slate-600"><FiArrowLeft size={20} /></Link>
        <h1 className="text-xl font-bold text-slate-800">{product.name}</h1>
        {product.total_stock <= product.reorder_level && (
          <Badge variant="orange">Low Stock</Badge>
        )}
      </div>

      {/* Product info */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
        {[
          ['Category', product.Category?.name],
          ['Generic Name', product.generic_name || '—'],
          ['SKU', product.sku],
          ['Unit', `${product.unit} (pack: ${product.pack_size})`],
          ['Sale Price', formatCurrency(product.sale_price)],
          ['GST', `${product.gst_percent}%`],
          ['Reorder Level', `${product.reorder_level} units`],
          ['Total Stock', `${product.total_stock} units`],
        ].map(([k, v]) => (
          <div key={k}>
            <p className="text-slate-400 text-xs">{k}</p>
            <p className="font-medium text-slate-700">{v}</p>
          </div>
        ))}
      </div>

      {/* Batches */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b">
          <h2 className="text-sm font-semibold text-slate-700">Stock Batches</h2>
          <button
            onClick={() => setShowAddBatch(true)}
            className="flex items-center gap-1 text-xs bg-blue-600 hover:bg-blue-700 text-white px-3 py-1.5 rounded-lg"
          >
            <FiPlus size={13} /> Add Batch
          </button>
        </div>
        {batches.length === 0 ? (
          <div className="p-6 text-center text-slate-400 text-sm">No batches. Add stock first.</div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b text-slate-500">
              <tr>
                <th className="px-4 py-3 font-medium text-left">Batch #</th>
                <th className="px-4 py-3 font-medium text-left">Expiry</th>
                <th className="px-4 py-3 font-medium text-right">Received</th>
                <th className="px-4 py-3 font-medium text-right">Remaining</th>
                <th className="px-4 py-3 font-medium text-right">Cost</th>
                <th className="px-4 py-3 font-medium text-center">Action</th>
              </tr>
            </thead>
            <tbody>
              {batches.map((b) => (
                <tr key={b.id} className="border-b last:border-0 hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono text-xs text-slate-700">{b.batch_number}</td>
                  <td className="px-4 py-3">{expiryBadge(b.expiry_date)}</td>
                  <td className="px-4 py-3 text-right text-slate-600">{b.quantity_received}</td>
                  <td className="px-4 py-3 text-right font-medium">{b.quantity_remaining}</td>
                  <td className="px-4 py-3 text-right text-slate-500">{b.cost_price ? formatCurrency(b.cost_price) : '—'}</td>
                  <td className="px-4 py-3 text-center">
                    <button
                      onClick={() => setEditingBatch(b)}
                      className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                      title="Edit batch"
                    >
                      <FiEdit2 size={14} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <Modal isOpen={showAddBatch} onClose={() => setShowAddBatch(false)} title="Add Stock Batch">
        <AddBatchForm productId={parseInt(id)} onSuccess={() => { setShowAddBatch(false); load(); }} onCancel={() => setShowAddBatch(false)} />
      </Modal>

      <Modal isOpen={!!editingBatch} onClose={() => setEditingBatch(null)} title="Edit Stock Batch">
        {editingBatch && (
          <EditBatchForm
            batch={editingBatch}
            onSuccess={() => { setEditingBatch(null); load(); }}
            onCancel={() => setEditingBatch(null)}
          />
        )}
      </Modal>
    </div>
  );
}
