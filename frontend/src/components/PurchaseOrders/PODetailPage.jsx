import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { FiArrowLeft, FiPackage } from 'react-icons/fi';
import { toast } from 'react-hot-toast';
import api from '../../services/api';
import Badge from '../common/Badge';
import Modal from '../common/Modal';
import { formatDate } from '../../utils/formatters';

const statusVariants = { draft: 'gray', sent: 'blue', received: 'green', partial: 'yellow', cancelled: 'red' };

function ReceiveStockModal({ po, onSuccess, onClose }) {
  const [items, setItems] = useState(
    po.items.map((i) => ({
      product_id: i.product_id,
      product_name: i.Product?.name,
      batch_number: '',
      expiry_date: '',
      quantity_received: i.quantity_ordered - i.quantity_received,
      cost_price: i.unit_cost || '',
    }))
  );
  const [receivedDate, setReceivedDate] = useState(new Date().toISOString().slice(0, 10));
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [loading, setLoading] = useState(false);

  const updateItem = (i, f, v) => setItems((p) => p.map((item, idx) => idx === i ? { ...item, [f]: v } : item));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post(`/purchase-orders/${po.id}/receive`, {
        received_date: receivedDate,
        invoice_number: invoiceNumber,
        items: items.filter((i) => i.quantity_received > 0),
      });
      toast.success('Stock received');
      onSuccess();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to receive stock');
    } finally { setLoading(false); }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Received Date *</label>
          <input type="date" value={receivedDate} onChange={(e) => setReceivedDate(e.target.value)} required className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Supplier Invoice #</label>
          <input type="text" value={invoiceNumber} onChange={(e) => setInvoiceNumber(e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
        </div>
      </div>

      <div className="space-y-3">
        {items.map((item, idx) => (
          <div key={idx} className="border border-slate-200 rounded-lg p-3 space-y-2">
            <p className="text-sm font-medium text-slate-700">{item.product_name}</p>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs text-slate-500 mb-1">Batch Number *</label>
                <input type="text" value={item.batch_number} onChange={(e) => updateItem(idx, 'batch_number', e.target.value)} required className="w-full border border-slate-300 rounded-lg px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Expiry Date *</label>
                <input type="date" value={item.expiry_date} onChange={(e) => updateItem(idx, 'expiry_date', e.target.value)} required className="w-full border border-slate-300 rounded-lg px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Qty Received</label>
                <input type="number" min="0" value={item.quantity_received} onChange={(e) => updateItem(idx, 'quantity_received', parseInt(e.target.value))} className="w-full border border-slate-300 rounded-lg px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Cost Price (₹)</label>
                <input type="number" min="0" step="0.01" value={item.cost_price} onChange={(e) => updateItem(idx, 'cost_price', e.target.value)} className="w-full border border-slate-300 rounded-lg px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="flex gap-3 justify-end">
        <button type="button" onClick={onClose} className="px-4 py-2 text-sm border border-slate-300 rounded-lg hover:bg-slate-50">Cancel</button>
        <button type="submit" disabled={loading} className="px-4 py-2 text-sm bg-green-600 hover:bg-green-700 disabled:opacity-60 text-white rounded-lg">
          {loading ? 'Receiving…' : 'Confirm Receipt'}
        </button>
      </div>
    </form>
  );
}

export default function PODetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [po, setPO] = useState(null);
  const [showReceive, setShowReceive] = useState(false);

  const load = async () => {
    const res = await api.get(`/purchase-orders/${id}`);
    setPO(res.data);
  };

  useEffect(() => { load(); }, [id]);

  if (!po) return <div className="text-slate-400 text-sm">Loading…</div>;

  const canReceive = ['draft', 'sent', 'partial'].includes(po.status);

  return (
    <div className="space-y-5 max-w-3xl">
      <div className="flex items-center gap-3">
        <button onClick={() => navigate('/purchase-orders')} className="text-slate-400 hover:text-slate-600"><FiArrowLeft size={20} /></button>
        <div className="flex-1">
          <h1 className="text-xl font-bold text-slate-800">{po.order_number}</h1>
          <div className="flex items-center gap-2 mt-1">
            <Badge variant={statusVariants[po.status]}>{po.status}</Badge>
            <span className="text-slate-400 text-xs">• {po.Supplier?.name} • {formatDate(po.order_date)}</span>
          </div>
        </div>
        {canReceive && (
          <button onClick={() => setShowReceive(true)} className="flex items-center gap-2 bg-green-600 hover:bg-green-700 text-white text-sm px-4 py-2 rounded-lg">
            <FiPackage size={15} /> Receive Stock
          </button>
        )}
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 border-b">
          <h2 className="text-sm font-semibold text-slate-700">Items</h2>
        </div>
        <table className="w-full text-sm">
          <thead className="bg-slate-50 border-b text-slate-500">
            <tr>
              <th className="px-4 py-3 font-medium text-left">Product</th>
              <th className="px-4 py-3 font-medium text-right">Ordered</th>
              <th className="px-4 py-3 font-medium text-right">Received</th>
              <th className="px-4 py-3 font-medium text-right">Unit Cost</th>
            </tr>
          </thead>
          <tbody>
            {po.items?.map((item) => (
              <tr key={item.id} className="border-b last:border-0">
                <td className="px-4 py-3 text-slate-700">{item.Product?.name}</td>
                <td className="px-4 py-3 text-right">{item.quantity_ordered}</td>
                <td className="px-4 py-3 text-right">{item.quantity_received}</td>
                <td className="px-4 py-3 text-right text-slate-500">{item.unit_cost ? `₹${item.unit_cost}` : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal isOpen={showReceive} onClose={() => setShowReceive(false)} title="Receive Stock" size="lg">
        <ReceiveStockModal po={po} onSuccess={() => { setShowReceive(false); load(); }} onClose={() => setShowReceive(false)} />
      </Modal>
    </div>
  );
}
