import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import { FiArrowLeft, FiRefreshCw } from 'react-icons/fi';
import api from '../../services/api';

const STATUS_BADGE = {
  active: 'bg-green-100 text-green-700',
  trial: 'bg-blue-100 text-blue-700',
  expired: 'bg-red-100 text-red-700',
  suspended: 'bg-amber-100 text-amber-700',
  cancelled: 'bg-slate-100 text-slate-600',
};

function badge(status) {
  return (
    <span className={`px-2 py-0.5 rounded text-xs font-medium ${STATUS_BADGE[status] || 'bg-slate-100 text-slate-600'}`}>
      {status}
    </span>
  );
}

export default function CompanyDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [company, setCompany] = useState(null);
  const [loading, setLoading] = useState(true);
  const [renewForm, setRenewForm] = useState({ plan_code: '', starts_at: new Date().toISOString().slice(0, 10), amount_paid: '', payment_reference: '', notes: '' });
  const [plans, setPlans] = useState([]);
  const [showRenew, setShowRenew] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const load = () => {
    setLoading(true);
    Promise.all([
      api.get(`/superadmin/companies/${id}`),
      api.get('/superadmin/plans'),
    ]).then(([compRes, planRes]) => {
      setCompany(compRes.data);
      setPlans(planRes.data.filter((p) => p.is_active));
    }).catch(() => toast.error('Failed to load company'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [id]);

  const handleRenew = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post(`/superadmin/companies/${id}/subscriptions`, {
        ...renewForm,
        amount_paid: parseFloat(renewForm.amount_paid) || 0,
      });
      toast.success('Subscription added');
      setShowRenew(false);
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to add subscription');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <div className="text-slate-500 text-sm">Loading...</div>;
  if (!company) return <div className="text-red-500 text-sm">Company not found.</div>;

  const activeSub = company.subscriptions?.find((s) => ['active', 'trial'].includes(s.status));

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex items-center gap-3">
        <button onClick={() => navigate('/superadmin/companies')} className="text-slate-400 hover:text-slate-700">
          <FiArrowLeft size={18} />
        </button>
        <h1 className="text-xl font-bold text-slate-800">{company.name}</h1>
        {badge(company.subscription_status)}
      </div>

      {/* Company info */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 grid grid-cols-2 gap-4 text-sm">
        <Info label="Phone" value={company.phone} />
        <Info label="Email" value={company.email} />
        <Info label="Address" value={company.address} />
        <Info label="Created" value={company.created_at?.slice(0, 10)} />
        <Info label="Max Staff" value={`${company.max_staff_users}`} />
        <Info label="Max Products" value={`${company.max_products}`} />
      </div>

      {/* Current subscription */}
      <div className="bg-white rounded-xl border border-slate-200 p-5">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-semibold text-slate-700">Current Subscription</h2>
          <button
            onClick={() => setShowRenew(!showRenew)}
            className="flex items-center gap-1.5 text-xs text-indigo-600 hover:underline"
          >
            <FiRefreshCw size={12} />
            {showRenew ? 'Cancel' : 'Add / Renew'}
          </button>
        </div>

        {activeSub ? (
          <div className="text-sm space-y-1">
            <p><span className="text-slate-500">Plan:</span> <strong>{activeSub.plan?.name}</strong></p>
            <p><span className="text-slate-500">Starts:</span> {activeSub.starts_at}</p>
            <p><span className="text-slate-500">Expires:</span> {activeSub.expires_at}</p>
            <p><span className="text-slate-500">Status:</span> {badge(activeSub.status)}</p>
            <p><span className="text-slate-500">Amount paid:</span> ₹{Number(activeSub.amount_paid).toLocaleString('en-IN')}</p>
          </div>
        ) : (
          <p className="text-sm text-slate-400">No active subscription.</p>
        )}

        {showRenew && (
          <form onSubmit={handleRenew} className="mt-4 space-y-3 border-t border-slate-100 pt-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Plan *</label>
                <select
                  required
                  value={renewForm.plan_code}
                  onChange={(e) => setRenewForm((f) => ({ ...f, plan_code: e.target.value }))}
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
                >
                  <option value="">Select</option>
                  {plans.map((p) => <option key={p.code} value={p.code}>{p.name} — ₹{Number(p.price).toLocaleString('en-IN')}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Start Date *</label>
                <input type="date" required value={renewForm.starts_at} onChange={(e) => setRenewForm((f) => ({ ...f, starts_at: e.target.value }))}
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Amount Paid (₹)</label>
                <input type="number" min="0" step="0.01" value={renewForm.amount_paid} onChange={(e) => setRenewForm((f) => ({ ...f, amount_paid: e.target.value }))}
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Payment Ref</label>
                <input type="text" value={renewForm.payment_reference} onChange={(e) => setRenewForm((f) => ({ ...f, payment_reference: e.target.value }))}
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400" />
              </div>
            </div>
            <button type="submit" disabled={submitting}
              className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-indigo-700 disabled:opacity-50">
              {submitting ? 'Saving...' : 'Save Subscription'}
            </button>
          </form>
        )}
      </div>

      {/* Subscription history */}
      <div className="bg-white rounded-xl border border-slate-200">
        <h2 className="font-semibold text-slate-700 px-5 py-3 border-b border-slate-100">Subscription History</h2>
        <table className="w-full text-sm">
          <thead className="bg-slate-50">
            <tr>
              <th className="text-left px-4 py-2 text-slate-500 font-medium">Plan</th>
              <th className="text-left px-4 py-2 text-slate-500 font-medium">Status</th>
              <th className="text-left px-4 py-2 text-slate-500 font-medium">Start</th>
              <th className="text-left px-4 py-2 text-slate-500 font-medium">Expires</th>
              <th className="text-left px-4 py-2 text-slate-500 font-medium">Amount</th>
            </tr>
          </thead>
          <tbody>
            {(company.subscriptions || []).map((s) => (
              <tr key={s.id} className="border-t border-slate-100">
                <td className="px-4 py-2">{s.plan?.name || '—'}</td>
                <td className="px-4 py-2">{badge(s.status)}</td>
                <td className="px-4 py-2 text-slate-600">{s.starts_at}</td>
                <td className="px-4 py-2 text-slate-600">{s.expires_at}</td>
                <td className="px-4 py-2 text-slate-600">₹{Number(s.amount_paid).toLocaleString('en-IN')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Users */}
      <div className="bg-white rounded-xl border border-slate-200">
        <h2 className="font-semibold text-slate-700 px-5 py-3 border-b border-slate-100">Users</h2>
        <table className="w-full text-sm">
          <thead className="bg-slate-50">
            <tr>
              <th className="text-left px-4 py-2 text-slate-500 font-medium">Name</th>
              <th className="text-left px-4 py-2 text-slate-500 font-medium">Email</th>
              <th className="text-left px-4 py-2 text-slate-500 font-medium">Role</th>
              <th className="text-left px-4 py-2 text-slate-500 font-medium">Active</th>
            </tr>
          </thead>
          <tbody>
            {(company.users || []).map((u) => (
              <tr key={u.id} className="border-t border-slate-100">
                <td className="px-4 py-2">{u.name}</td>
                <td className="px-4 py-2 text-slate-600">{u.email}</td>
                <td className="px-4 py-2">
                  <span className="px-2 py-0.5 rounded text-xs font-medium bg-slate-100 text-slate-700">{u.role}</span>
                </td>
                <td className="px-4 py-2">{u.is_active ? '✓' : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Info({ label, value }) {
  return (
    <div>
      <p className="text-xs text-slate-400">{label}</p>
      <p className="font-medium text-slate-700">{value || '—'}</p>
    </div>
  );
}
