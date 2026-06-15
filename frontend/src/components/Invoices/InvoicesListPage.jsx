import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiSearch, FiEye, FiPrinter, FiX } from 'react-icons/fi';
import { toast } from 'react-hot-toast';
import api from '../../services/api';
import Badge from '../common/Badge';
import { formatCurrency, formatDate } from '../../utils/formatters';

const PAYMENT_METHODS = ['cash', 'card', 'upi', 'credit'];
const PAYMENT_STATUSES = ['paid', 'pending', 'partial'];
const PAGE_SIZE = 20;

const statusVariant = (s) => ({ paid: 'green', pending: 'yellow', partial: 'yellow' }[s] || 'gray');

function FilterBar({ filters, setFilters, onClear }) {
  const set = (key) => (e) => setFilters((f) => ({ ...f, [key]: e.target.value, page: 1 }));

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
      <div className="flex flex-wrap gap-3">
        {/* Invoice # search */}
        <div className="relative flex-1 min-w-40">
          <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
          <input
            value={filters.search}
            onChange={set('search')}
            placeholder="Invoice number…"
            className="w-full pl-8 pr-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        {/* Customer name search */}
        <div className="relative flex-1 min-w-40">
          <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
          <input
            value={filters.customer}
            onChange={set('customer')}
            placeholder="Customer name…"
            className="w-full pl-8 pr-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        {/* Date From */}
        <div className="flex-1 min-w-36">
          <label className="block text-xs text-slate-400 mb-1">From</label>
          <input
            type="date"
            value={filters.from}
            onChange={set('from')}
            className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        {/* Date To */}
        <div className="flex-1 min-w-36">
          <label className="block text-xs text-slate-400 mb-1">To</label>
          <input
            type="date"
            value={filters.to}
            onChange={set('to')}
            className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        {/* Payment method */}
        <div className="flex-1 min-w-32">
          <label className="block text-xs text-slate-400 mb-1">Payment</label>
          <select
            value={filters.payment_method}
            onChange={set('payment_method')}
            className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">All methods</option>
            {PAYMENT_METHODS.map((m) => (
              <option key={m} value={m}>{m.charAt(0).toUpperCase() + m.slice(1)}</option>
            ))}
          </select>
        </div>

        {/* Status */}
        <div className="flex-1 min-w-32">
          <label className="block text-xs text-slate-400 mb-1">Status</label>
          <select
            value={filters.payment_status}
            onChange={set('payment_status')}
            className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">All statuses</option>
            {PAYMENT_STATUSES.map((s) => (
              <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>
            ))}
          </select>
        </div>

        {/* Clear */}
        <div className="flex items-end">
          <button
            onClick={onClear}
            className="flex items-center gap-1.5 px-3 py-2 text-sm border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-500"
          >
            <FiX size={14} /> Clear
          </button>
        </div>
      </div>
    </div>
  );
}

const defaultFilters = {
  search: '',
  customer: '',
  from: '',
  to: '',
  payment_method: '',
  payment_status: '',
  page: 1,
};

export default function InvoicesListPage() {
  const navigate = useNavigate();
  const [filters, setFilters] = useState({ ...defaultFilters });
  const [invoices, setInvoices] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);

  const fetchInvoices = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page: filters.page, limit: PAGE_SIZE };
      if (filters.search) params.search = filters.search;
      if (filters.from) params.from = filters.from;
      if (filters.to) params.to = filters.to;
      if (filters.payment_method) params.payment_method = filters.payment_method;
      if (filters.payment_status) params.payment_status = filters.payment_status;
      // customer filter is client-side since the API filters by invoice_number
      const res = await api.get('/invoices', { params });
      let data = res.data.data;
      if (filters.customer) {
        const q = filters.customer.toLowerCase();
        data = data.filter((inv) => inv.customer_name?.toLowerCase().includes(q));
      }
      setInvoices(data);
      setTotal(res.data.total);
    } catch {
      toast.error('Failed to load invoices');
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => { fetchInvoices(); }, [fetchInvoices]);

  const totalPages = Math.ceil(total / PAGE_SIZE);

  const handleReprint = async (invoice) => {
    try {
      const res = await api.get(`/invoices/${invoice.id}/pdf?duplicate=true`, { responseType: 'blob' });
      const url = URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      const a = document.createElement('a');
      a.href = url;
      a.target = '_blank';
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error('Failed to generate duplicate PDF');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-800">Invoices</h1>
          <p className="text-xs text-slate-400 mt-0.5">{total} invoice{total !== 1 ? 's' : ''} found</p>
        </div>
      </div>

      <FilterBar
        filters={filters}
        setFilters={setFilters}
        onClear={() => setFilters({ ...defaultFilters })}
      />

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-slate-400 text-sm">Loading…</div>
        ) : invoices.length === 0 ? (
          <div className="p-10 text-center text-slate-400 text-sm">No invoices match your filters.</div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b text-slate-500">
              <tr>
                <th className="px-4 py-3 font-medium text-left">Invoice #</th>
                <th className="px-4 py-3 font-medium text-left">Date</th>
                <th className="px-4 py-3 font-medium text-left">Customer</th>
                <th className="px-4 py-3 font-medium text-right">GST</th>
                <th className="px-4 py-3 font-medium text-right">Grand Total</th>
                <th className="px-4 py-3 font-medium text-left">Payment</th>
                <th className="px-4 py-3 font-medium text-left">Status</th>
                <th className="px-4 py-3 font-medium text-left">Actions</th>
              </tr>
            </thead>
            <tbody>
              {invoices.map((inv) => (
                <tr
                  key={inv.id}
                  className={`border-b last:border-0 hover:bg-slate-50 ${inv.is_cancelled ? 'opacity-50' : ''}`}
                >
                  <td className="px-4 py-3 font-mono text-xs font-medium text-blue-600">
                    {inv.invoice_number}
                    {inv.is_cancelled && <span className="ml-1 text-red-400">(Cancelled)</span>}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{formatDate(inv.sale_date)}</td>
                  <td className="px-4 py-3 text-slate-700">{inv.customer_name || '—'}</td>
                  <td className="px-4 py-3 text-right text-indigo-600">
                    {parseFloat(inv.tax_amount) > 0 ? formatCurrency(inv.tax_amount) : <span className="text-slate-300">—</span>}
                  </td>
                  <td className="px-4 py-3 text-right font-semibold text-slate-800">{formatCurrency(inv.grand_total)}</td>
                  <td className="px-4 py-3 capitalize text-slate-600">{inv.payment_method}</td>
                  <td className="px-4 py-3">
                    <Badge variant={statusVariant(inv.payment_status)}>{inv.payment_status}</Badge>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-2">
                      <button
                        onClick={() => navigate(`/invoices/${inv.id}`)}
                        className="text-slate-400 hover:text-blue-600"
                        title="View invoice"
                      >
                        <FiEye size={15} />
                      </button>
                      <button
                        onClick={() => handleReprint(inv)}
                        className="text-slate-400 hover:text-indigo-600"
                        title="Reprint (duplicate copy)"
                      >
                        <FiPrinter size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between text-sm text-slate-600">
          <span>Page {filters.page} of {totalPages}</span>
          <div className="flex gap-2">
            <button
              disabled={filters.page <= 1}
              onClick={() => setFilters((f) => ({ ...f, page: f.page - 1 }))}
              className="px-3 py-1.5 border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40"
            >
              Previous
            </button>
            <button
              disabled={filters.page >= totalPages}
              onClick={() => setFilters((f) => ({ ...f, page: f.page + 1 }))}
              className="px-3 py-1.5 border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
