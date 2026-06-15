import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiPlus, FiEye } from 'react-icons/fi';
import api from '../../services/api';
import Badge from '../common/Badge';
import Pagination from '../common/Pagination';
import { formatDate, formatCurrency } from '../../utils/formatters';

const statusVariants = {
  draft: 'gray', sent: 'blue', received: 'green', partial: 'yellow', cancelled: 'red',
};

export default function PurchaseOrdersPage() {
  const [orders, setOrders] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');

  const fetch = async () => {
    const params = { page, limit: 20 };
    if (status) params.status = status;
    const res = await api.get('/purchase-orders', { params });
    setOrders(res.data.data);
    setTotal(res.data.total);
  };

  useEffect(() => { fetch(); }, [page, status]);

  const statuses = ['', 'draft', 'sent', 'partial', 'received', 'cancelled'];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-slate-800">Purchase Orders</h1>
        <Link to="/purchase-orders/new" className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white text-sm px-4 py-2 rounded-lg">
          <FiPlus size={16} /> New PO
        </Link>
      </div>

      {/* Status filter */}
      <div className="flex gap-2 flex-wrap">
        {statuses.map((s) => (
          <button
            key={s}
            onClick={() => { setStatus(s); setPage(1); }}
            className={`px-3 py-1.5 rounded-lg text-sm capitalize transition-colors ${status === s ? 'bg-blue-600 text-white' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'}`}
          >
            {s || 'All'}
          </button>
        ))}
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {orders.length === 0 ? (
          <div className="p-8 text-center text-slate-400 text-sm">No purchase orders found.</div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b text-slate-500">
              <tr>
                <th className="px-4 py-3 font-medium text-left">PO Number</th>
                <th className="px-4 py-3 font-medium text-left">Supplier</th>
                <th className="px-4 py-3 font-medium text-left">Date</th>
                <th className="px-4 py-3 font-medium text-left">Status</th>
                <th className="px-4 py-3 font-medium text-left">Actions</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((po) => (
                <tr key={po.id} className="border-b last:border-0 hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono text-xs text-slate-700">{po.order_number}</td>
                  <td className="px-4 py-3 text-slate-700">{po.Supplier?.name}</td>
                  <td className="px-4 py-3 text-slate-500">{formatDate(po.order_date)}</td>
                  <td className="px-4 py-3"><Badge variant={statusVariants[po.status]}>{po.status}</Badge></td>
                  <td className="px-4 py-3">
                    <Link to={`/purchase-orders/${po.id}`} className="text-slate-400 hover:text-blue-600">
                      <FiEye size={15} />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <Pagination page={page} total={total} limit={20} onPageChange={setPage} />
    </div>
  );
}
