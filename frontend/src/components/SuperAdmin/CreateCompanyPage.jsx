import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import api from '../../services/api';

const EMPTY_FORM = {
  company: { name: '', address: '', phone: '', email: '' },
  admin: { name: '', email: '', password: '', phone: '' },
  subscription: { plan_code: '', starts_at: new Date().toISOString().slice(0, 10), amount_paid: '', payment_reference: '', notes: '' },
};

export default function CreateCompanyPage() {
  const [form, setForm] = useState(EMPTY_FORM);
  const [plans, setPlans] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    api.get('/superadmin/plans').then((r) => {
      setPlans(r.data.filter((p) => p.is_active));
      if (r.data.length > 0) {
        setForm((f) => ({ ...f, subscription: { ...f.subscription, plan_code: r.data[0].code } }));
      }
    }).catch(() => {});
  }, []);

  const setSection = (section, field, value) => {
    setForm((f) => ({ ...f, [section]: { ...f[section], [field]: value } }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload = {
        company: form.company,
        admin: form.admin,
        subscription: {
          ...form.subscription,
          amount_paid: parseFloat(form.subscription.amount_paid) || 0,
        },
      };
      const res = await api.post('/superadmin/companies', payload);
      toast.success(`Company "${res.data.company.name}" created`);
      navigate(`/superadmin/companies/${res.data.company.id}`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create company');
    } finally {
      setSubmitting(false);
    }
  };

  const selectedPlan = plans.find((p) => p.code === form.subscription.plan_code);

  return (
    <div className="max-w-2xl space-y-6">
      <h1 className="text-xl font-bold text-slate-800">New Company</h1>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Company Info */}
        <section className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <h2 className="font-semibold text-slate-700">Company Info</h2>
          <Field label="Company Name *" required value={form.company.name} onChange={(v) => setSection('company', 'name', v)} />
          <Field label="Address" value={form.company.address} onChange={(v) => setSection('company', 'address', v)} />
          <div className="grid grid-cols-2 gap-3">
            <Field label="Phone" value={form.company.phone} onChange={(v) => setSection('company', 'phone', v)} />
            <Field label="Email" type="email" value={form.company.email} onChange={(v) => setSection('company', 'email', v)} />
          </div>
        </section>

        {/* Admin Account */}
        <section className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <h2 className="font-semibold text-slate-700">Admin Account</h2>
          <Field label="Name *" required value={form.admin.name} onChange={(v) => setSection('admin', 'name', v)} />
          <div className="grid grid-cols-2 gap-3">
            <Field label="Email *" type="email" required value={form.admin.email} onChange={(v) => setSection('admin', 'email', v)} />
            <Field label="Phone" value={form.admin.phone} onChange={(v) => setSection('admin', 'phone', v)} />
          </div>
          <Field label="Password *" type="password" required minLength={8} value={form.admin.password} onChange={(v) => setSection('admin', 'password', v)} />
        </section>

        {/* Subscription */}
        <section className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <h2 className="font-semibold text-slate-700">Subscription</h2>
          <div>
            <label className="block text-sm font-medium text-slate-600 mb-1">Plan *</label>
            <select
              value={form.subscription.plan_code}
              onChange={(e) => setSection('subscription', 'plan_code', e.target.value)}
              required
              className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
            >
              <option value="">Select plan</option>
              {plans.map((p) => (
                <option key={p.code} value={p.code}>
                  {p.name} — ₹{Number(p.price).toLocaleString('en-IN')} / {p.duration_months > 0 ? `${p.duration_months} month(s)` : `${p.duration_days} days`}
                </option>
              ))}
            </select>
          </div>

          {selectedPlan && (
            <div className="bg-indigo-50 rounded-lg px-4 py-3 text-xs text-indigo-700 space-y-1">
              <p>Max staff: <strong>{selectedPlan.max_staff_users}</strong></p>
              <p>Max products: <strong>{selectedPlan.max_products}</strong></p>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <Field label="Start Date *" type="date" required value={form.subscription.starts_at} onChange={(v) => setSection('subscription', 'starts_at', v)} />
            <Field label="Amount Paid (₹)" type="number" min="0" step="0.01" value={form.subscription.amount_paid} onChange={(v) => setSection('subscription', 'amount_paid', v)} />
          </div>
          <Field label="Payment Reference" value={form.subscription.payment_reference} onChange={(v) => setSection('subscription', 'payment_reference', v)} />
          <div>
            <label className="block text-sm font-medium text-slate-600 mb-1">Notes</label>
            <textarea
              value={form.subscription.notes}
              onChange={(e) => setSection('subscription', 'notes', e.target.value)}
              rows={2}
              className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
            />
          </div>
        </section>

        <div className="flex gap-3">
          <button
            type="submit"
            disabled={submitting}
            className="bg-indigo-600 text-white px-6 py-2 rounded-lg text-sm hover:bg-indigo-700 disabled:opacity-50"
          >
            {submitting ? 'Creating...' : 'Create Company'}
          </button>
          <button
            type="button"
            onClick={() => navigate('/superadmin/companies')}
            className="px-6 py-2 rounded-lg text-sm border border-slate-200 hover:bg-slate-50"
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}

function Field({ label, type = 'text', required, value, onChange, ...rest }) {
  return (
    <div>
      <label className="block text-sm font-medium text-slate-600 mb-1">{label}</label>
      <input
        type={type}
        required={required}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
        {...rest}
      />
    </div>
  );
}
