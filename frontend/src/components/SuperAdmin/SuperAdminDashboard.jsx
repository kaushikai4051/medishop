import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiUsers, FiCheckCircle, FiClock, FiXCircle, FiAlertCircle } from 'react-icons/fi';
import api from '../../services/api';

function StatCard({ label, value, icon: Icon, color }) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5 flex items-center gap-4">
      <div className={`p-3 rounded-lg ${color}`}>
        <Icon size={20} className="text-white" />
      </div>
      <div>
        <p className="text-2xl font-bold text-slate-800">{value ?? '—'}</p>
        <p className="text-sm text-slate-500">{label}</p>
      </div>
    </div>
  );
}

const STATUS_BADGE = {
  active: 'bg-green-100 text-green-700',
  trial: 'bg-blue-100 text-blue-700',
  expired: 'bg-red-100 text-red-700',
  suspended: 'bg-amber-100 text-amber-700',
  cancelled: 'bg-slate-100 text-slate-600',
};

export default function SuperAdminDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/superadmin/dashboard')
      .then((r) => setData(r.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="text-slate-500 text-sm">Loading dashboard...</div>;
  if (!data) return <div className="text-red-500 text-sm">Failed to load dashboard.</div>;

  const { summary, revenue, expiring_soon } = data;

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold text-slate-800">Super Admin Dashboard</h1>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Companies" value={summary.total_companies} icon={FiUsers} color="bg-indigo-500" />
        <StatCard label="Active" value={summary.active} icon={FiCheckCircle} color="bg-green-500" />
        <StatCard label="Trial" value={summary.trial} icon={FiClock} color="bg-blue-500" />
        <StatCard label="Expired / Suspended" value={(summary.expired || 0) + (summary.suspended || 0)} icon={FiXCircle} color="bg-red-500" />
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-5">
        <p className="text-sm font-semibold text-slate-600 mb-1">Revenue this month</p>
        <p className="text-3xl font-bold text-indigo-700">
          ₹{Number(revenue.this_month).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
        </p>
      </div>

      {expiring_soon.length > 0 && (
        <div className="bg-white rounded-xl border border-amber-200">
          <div className="px-5 py-3 border-b border-amber-100 flex items-center gap-2">
            <FiAlertCircle size={16} className="text-amber-500" />
            <h2 className="text-sm font-semibold text-amber-700">Expiring within 7 days ({expiring_soon.length})</h2>
          </div>
          <table className="w-full text-sm">
            <thead className="bg-slate-50">
              <tr>
                <th className="text-left px-5 py-2 text-slate-500 font-medium">Company</th>
                <th className="text-left px-5 py-2 text-slate-500 font-medium">Plan</th>
                <th className="text-left px-5 py-2 text-slate-500 font-medium">Expires</th>
                <th className="text-left px-5 py-2 text-slate-500 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {expiring_soon.map((s) => (
                <tr key={s.id} className="border-t border-slate-100 hover:bg-slate-50">
                  <td className="px-5 py-2">
                    <Link to={`/superadmin/companies/${s.id}`} className="text-indigo-600 hover:underline font-medium">
                      {s.name}
                    </Link>
                  </td>
                  <td className="px-5 py-2 text-slate-600">{s.plan || '—'}</td>
                  <td className="px-5 py-2 text-slate-600">{s.expires_at}</td>
                  <td className="px-5 py-2">
                    <span className={`px-2 py-0.5 rounded text-xs font-medium ${STATUS_BADGE[s.status] || ''}`}>
                      {s.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
