import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { FiPackage, FiAlertTriangle, FiClock, FiDollarSign } from 'react-icons/fi';
import api from '../../services/api';
import { useAlertStore } from '../../store/alertStore';
import { formatCurrency, formatDate, daysUntilExpiry } from '../../utils/formatters';
import Badge from '../common/Badge';

function StatCard({ icon: Icon, label, value, color, sub }) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5">
      <div className="flex items-center justify-between mb-3">
        <span className="text-slate-500 text-sm">{label}</span>
        <div className={`p-2 rounded-lg ${color}`}>
          <Icon size={18} className="text-white" />
        </div>
      </div>
      <p className="text-2xl font-bold text-slate-800">{value}</p>
      {sub && <p className="text-xs text-slate-400 mt-1">{sub}</p>}
    </div>
  );
}

export default function DashboardPage() {
  const [data, setData] = useState(null);
  const [salesData, setSalesData] = useState([]);
  const setAlerts = useAlertStore((s) => s.setAlerts);

  useEffect(() => {
    api.get('/reports/dashboard').then((r) => {
      setData(r.data);
      setAlerts(r.data.lowStockCount, r.data.nearExpiryCount);
    });
    api.get('/reports/sales?period=daily&from=' + new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10))
      .then((r) => setSalesData(r.data.data || []));
  }, []);

  if (!data) return <div className="text-slate-400 text-sm">Loading dashboard…</div>;

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold text-slate-800">Dashboard</h1>

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={FiPackage} label="Total Products" value={data.totalProducts} color="bg-blue-500" />
        <StatCard icon={FiAlertTriangle} label="Low Stock" value={data.lowStockCount} color="bg-red-500" sub="Below reorder level" />
        <StatCard icon={FiClock} label="Near Expiry" value={data.nearExpiryCount} color="bg-amber-500" sub="Expiring soon" />
        <StatCard icon={FiDollarSign} label="Today's Sales" value={formatCurrency(data.todayTotal)} color="bg-green-500" sub={`${data.todayCount} invoice(s)`} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Sales chart */}
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-5">
          <h2 className="text-sm font-semibold text-slate-700 mb-4">Sales (Last 7 Days)</h2>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={salesData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="period" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip formatter={(v) => formatCurrency(v)} />
              <Bar dataKey="total" fill="#3b82f6" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Near expiry */}
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <h2 className="text-sm font-semibold text-slate-700 mb-4">Near Expiry</h2>
          {data.nearExpiryItems.length === 0 ? (
            <p className="text-slate-400 text-sm">No items near expiry</p>
          ) : (
            <ul className="space-y-2">
              {data.nearExpiryItems.map((b) => {
                const days = daysUntilExpiry(b.expiry_date);
                return (
                  <li key={b.id} className="flex items-center justify-between text-sm">
                    <span className="truncate text-slate-700 max-w-[130px]">{b.Product?.name}</span>
                    <Badge variant={days <= 30 ? 'red' : 'orange'}>{days}d left</Badge>
                  </li>
                );
              })}
            </ul>
          )}
          <Link to="/reports" className="text-blue-600 text-xs mt-3 block hover:underline">View all →</Link>
        </div>
      </div>

      {/* Recent invoices */}
      <div className="bg-white rounded-xl border border-slate-200 p-5">
        <h2 className="text-sm font-semibold text-slate-700 mb-4">Recent Invoices</h2>
        {data.recentInvoices.length === 0 ? (
          <p className="text-slate-400 text-sm">No invoices yet</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-slate-500 border-b">
                <th className="pb-2 font-medium">Invoice #</th>
                <th className="pb-2 font-medium">Customer</th>
                <th className="pb-2 font-medium">Date</th>
                <th className="pb-2 font-medium text-right">Amount</th>
              </tr>
            </thead>
            <tbody>
              {data.recentInvoices.map((inv) => (
                <tr key={inv.id} className="border-b last:border-0">
                  <td className="py-2 text-blue-600 font-mono text-xs">{inv.invoice_number}</td>
                  <td className="py-2 text-slate-700">{inv.customer_name}</td>
                  <td className="py-2 text-slate-500">{formatDate(inv.sale_date)}</td>
                  <td className="py-2 text-right font-medium">{formatCurrency(inv.grand_total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
