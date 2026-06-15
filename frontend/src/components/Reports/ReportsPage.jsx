import { useState, useEffect } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import api from '../../services/api';
import Badge from '../common/Badge';
import { formatCurrency, formatDate, daysUntilExpiry, expiryStatus } from '../../utils/formatters';

const tabs = ['Sales', 'Expiry', 'Low Stock', 'Valuation'];

function SalesReport() {
  const [data, setData] = useState([]);
  const [summary, setSummary] = useState({ total: 0, count: 0 });
  const [period, setPeriod] = useState('daily');
  const [from, setFrom] = useState(() => {
    const d = new Date(); d.setDate(d.getDate() - 30); return d.toISOString().slice(0, 10);
  });
  const [to, setTo] = useState(new Date().toISOString().slice(0, 10));

  const fetch = () => {
    api.get('/reports/sales', { params: { period, from, to } }).then((r) => {
      setData(r.data.data);
      const totals = r.data.data.reduce((acc, d) => ({ total: acc.total + parseFloat(d.total), count: acc.count + parseInt(d.count) }), { total: 0, count: 0 });
      setSummary(totals);
    });
  };

  useEffect(() => { fetch(); }, [period, from, to]);

  return (
    <div className="space-y-4">
      <div className="flex gap-3 flex-wrap items-end">
        <div>
          <label className="block text-xs text-slate-500 mb-1">Period</label>
          <select value={period} onChange={(e) => setPeriod(e.target.value)} className="border border-slate-300 rounded-lg px-3 py-1.5 text-sm">
            <option value="daily">Daily</option>
            <option value="monthly">Monthly</option>
          </select>
        </div>
        <div>
          <label className="block text-xs text-slate-500 mb-1">From</label>
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="border border-slate-300 rounded-lg px-3 py-1.5 text-sm" />
        </div>
        <div>
          <label className="block text-xs text-slate-500 mb-1">To</label>
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="border border-slate-300 rounded-lg px-3 py-1.5 text-sm" />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Total Revenue</p>
          <p className="text-2xl font-bold text-slate-800 mt-1">{formatCurrency(summary.total)}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Invoices</p>
          <p className="text-2xl font-bold text-slate-800 mt-1">{summary.count}</p>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <ResponsiveContainer width="100%" height={250}>
          <BarChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
            <XAxis dataKey="period" tick={{ fontSize: 10 }} />
            <YAxis tick={{ fontSize: 10 }} />
            <Tooltip formatter={(v) => formatCurrency(v)} />
            <Bar dataKey="total" fill="#3b82f6" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function ExpiryReport() {
  const [data, setData] = useState({ nearExpiry: [], expired: [] });
  const [days, setDays] = useState(90);

  useEffect(() => {
    api.get('/reports/expiry', { params: { days } }).then((r) => setData(r.data));
  }, [days]);

  const statusBadge = (expiryDate) => {
    const status = expiryStatus(expiryDate);
    const d = daysUntilExpiry(expiryDate);
    const variants = { expired: 'red', critical: 'orange', warning: 'yellow', ok: 'green' };
    return <Badge variant={variants[status]}>{status === 'expired' ? 'Expired' : `${d}d`}</Badge>;
  };

  const BatchTable = ({ batches, title }) => (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="px-4 py-3 border-b"><h3 className="text-sm font-semibold text-slate-700">{title} ({batches.length})</h3></div>
      {batches.length === 0 ? <p className="px-4 py-4 text-slate-400 text-sm">None found.</p> : (
        <table className="w-full text-sm">
          <thead className="bg-slate-50 border-b text-slate-500">
            <tr>
              <th className="px-4 py-2 font-medium text-left">Product</th>
              <th className="px-4 py-2 font-medium text-left">Category</th>
              <th className="px-4 py-2 font-medium text-left">Batch #</th>
              <th className="px-4 py-2 font-medium text-center">Status</th>
              <th className="px-4 py-2 font-medium text-right">Remaining</th>
            </tr>
          </thead>
          <tbody>
            {batches.map((b) => (
              <tr key={b.id} className="border-b last:border-0">
                <td className="px-4 py-2">{b.Product?.name}</td>
                <td className="px-4 py-2 text-slate-500">{b.Product?.Category?.name}</td>
                <td className="px-4 py-2 font-mono text-xs">{b.batch_number}</td>
                <td className="px-4 py-2 text-center">{statusBadge(b.expiry_date)}</td>
                <td className="px-4 py-2 text-right">{b.quantity_remaining}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <label className="text-sm text-slate-600">Show items expiring within</label>
        <input type="number" min="1" max="365" value={days} onChange={(e) => setDays(e.target.value)}
          className="w-20 border border-slate-300 rounded-lg px-3 py-1.5 text-sm" />
        <span className="text-sm text-slate-600">days</span>
      </div>
      <BatchTable batches={data.expired} title="Expired (with remaining stock)" />
      <BatchTable batches={data.nearExpiry} title="Near Expiry" />
    </div>
  );
}

function LowStockReport() {
  const [data, setData] = useState([]);
  useEffect(() => { api.get('/reports/low-stock').then((r) => setData(r.data)); }, []);

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      {data.length === 0 ? <p className="p-6 text-slate-400 text-sm text-center">No low stock items. Great!</p> : (
        <table className="w-full text-sm">
          <thead className="bg-slate-50 border-b text-slate-500">
            <tr>
              <th className="px-4 py-3 font-medium text-left">Product</th>
              <th className="px-4 py-3 font-medium text-left">Category</th>
              <th className="px-4 py-3 font-medium text-right">Current Stock</th>
              <th className="px-4 py-3 font-medium text-right">Reorder Level</th>
              <th className="px-4 py-3 font-medium text-right">Reorder Qty</th>
            </tr>
          </thead>
          <tbody>
            {data.map((p) => (
              <tr key={p.id} className="border-b last:border-0">
                <td className="px-4 py-3 font-medium">{p.name}</td>
                <td className="px-4 py-3 text-slate-500">{p.category_name}</td>
                <td className="px-4 py-3 text-right"><Badge variant={p.total_stock === 0 ? 'red' : 'orange'}>{p.total_stock} {p.unit}</Badge></td>
                <td className="px-4 py-3 text-right text-slate-500">{p.reorder_level}</td>
                <td className="px-4 py-3 text-right text-slate-500">{p.reorder_quantity}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

function ValuationReport() {
  const [data, setData] = useState({ grandTotal: 0, products: [] });
  useEffect(() => { api.get('/reports/stock-valuation').then((r) => setData(r.data)); }, []);

  return (
    <div className="space-y-4">
      <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
        <p className="text-xs text-blue-600">Total Stock Value</p>
        <p className="text-2xl font-bold text-blue-700">{formatCurrency(data.grandTotal)}</p>
      </div>
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 border-b text-slate-500">
            <tr>
              <th className="px-4 py-3 font-medium text-left">Product</th>
              <th className="px-4 py-3 font-medium text-left">Category</th>
              <th className="px-4 py-3 font-medium text-right">Stock</th>
              <th className="px-4 py-3 font-medium text-right">Value</th>
            </tr>
          </thead>
          <tbody>
            {data.products.map((p) => (
              <tr key={p.id} className="border-b last:border-0">
                <td className="px-4 py-3">{p.name}</td>
                <td className="px-4 py-3 text-slate-500">{p.category_name}</td>
                <td className="px-4 py-3 text-right">{p.total_stock} {p.unit}</td>
                <td className="px-4 py-3 text-right font-medium">{formatCurrency(p.total_value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function ReportsPage() {
  const [activeTab, setActiveTab] = useState('Sales');

  return (
    <div className="space-y-5">
      <h1 className="text-xl font-bold text-slate-800">Reports</h1>

      <div className="flex gap-1 border-b border-slate-200">
        {tabs.map((tab) => (
          <button key={tab} onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 text-sm font-medium transition-colors border-b-2 -mb-px ${
              activeTab === tab ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}>
            {tab}
          </button>
        ))}
      </div>

      {activeTab === 'Sales' && <SalesReport />}
      {activeTab === 'Expiry' && <ExpiryReport />}
      {activeTab === 'Low Stock' && <LowStockReport />}
      {activeTab === 'Valuation' && <ValuationReport />}
    </div>
  );
}
