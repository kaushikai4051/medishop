import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import { FiPlus, FiSearch, FiPause, FiPlay } from 'react-icons/fi';
import api from '../../services/api';

const STATUS_BADGE = {
  active: 'bg-green-100 text-green-700',
  trial: 'bg-blue-100 text-blue-700',
  expired: 'bg-red-100 text-red-700',
  suspended: 'bg-amber-100 text-amber-700',
  cancelled: 'bg-slate-100 text-slate-600',
};

export default function CompaniesListPage() {
  const [companies, setCompanies] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    setLoading(true);
    const params = new URLSearchParams({ page, limit: 20 });
    if (search) params.set('search', search);
    if (statusFilter) params.set('status', statusFilter);
    api.get(`/superadmin/companies?${params}`)
      .then((r) => { setCompanies(r.data.data); setTotal(r.data.total); })
      .catch(() => toast.error('Failed to load companies'))
      .finally(() => setLoading(false));
  }, [page, search, statusFilter]);

  useEffect(() => { load(); }, [load]);

  const handleSuspend = async (id) => {
    if (!window.confirm('Suspend this company? Their users will be blocked immediately.')) return;
    try {
      await api.put(`/superadmin/companies/${id}/suspend`);
      toast.success('Company suspended');
      load();
    } catch {
      toast.error('Failed to suspend');
    }
  };

  const handleActivate = async (id) => {
    try {
      await api.put(`/superadmin/companies/${id}/activate`);
      toast.success('Company reactivated');
      load();
    } catch {
      toast.error('Failed to activate');
    }
  };

  const totalPages = Math.ceil(total / 20);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-slate-800">Companies ({total})</h1>
        <Link
          to="/superadmin/companies/new"
          className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-indigo-700"
        >
          <FiPlus size={15} />
          New Company
        </Link>
      </div>

      <div className="flex gap-3">
        <div className="relative flex-1 max-w-xs">
          <FiSearch size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search by name..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            className="w-full pl-8 pr-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
          className="border border-slate-200 rounded-lg text-sm px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-400"
        >
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="trial">Trial</option>
          <option value="expired">Expired</option>
          <option value="suspended">Suspended</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              <th className="text-left px-4 py-3 text-slate-500 font-medium">Company</th>
              <th className="text-left px-4 py-3 text-slate-500 font-medium">Admin</th>
              <th className="text-left px-4 py-3 text-slate-500 font-medium">Plan</th>
              <th className="text-left px-4 py-3 text-slate-500 font-medium">Status</th>
              <th className="text-left px-4 py-3 text-slate-500 font-medium">Expires</th>
              <th className="text-left px-4 py-3 text-slate-500 font-medium">Staff</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={7} className="text-center py-10 text-slate-400">Loading...</td>
              </tr>
            ) : companies.length === 0 ? (
              <tr>
                <td colSpan={7} className="text-center py-10 text-slate-400">No companies found</td>
              </tr>
            ) : (
              companies.map((c) => (
                <tr key={c.id} className="border-t border-slate-100 hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <Link to={`/superadmin/companies/${c.id}`} className="font-medium text-indigo-600 hover:underline">
                      {c.name}
                    </Link>
                    {c.email && <p className="text-xs text-slate-400">{c.email}</p>}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{c.admin_email || '—'}</td>
                  <td className="px-4 py-3 text-slate-600">{c.plan_name || '—'}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded text-xs font-medium ${STATUS_BADGE[c.subscription_status] || ''}`}>
                      {c.subscription_status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{c.subscription_expires_at || '—'}</td>
                  <td className="px-4 py-3 text-slate-600">{c.staff_count} / {c.max_staff_users}</td>
                  <td className="px-4 py-3">
                    {c.subscription_status === 'suspended' ? (
                      <button
                        onClick={() => handleActivate(c.id)}
                        title="Activate"
                        className="p-1.5 rounded text-green-600 hover:bg-green-50"
                      >
                        <FiPlay size={14} />
                      </button>
                    ) : (
                      <button
                        onClick={() => handleSuspend(c.id)}
                        title="Suspend"
                        className="p-1.5 rounded text-amber-600 hover:bg-amber-50"
                      >
                        <FiPause size={14} />
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between text-sm text-slate-500">
          <span>Page {page} of {totalPages}</span>
          <div className="flex gap-2">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
              className="px-3 py-1 border rounded disabled:opacity-40"
            >
              Prev
            </button>
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
              className="px-3 py-1 border rounded disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
