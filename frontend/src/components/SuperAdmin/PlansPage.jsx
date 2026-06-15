import { useEffect, useState } from 'react';
import api from '../../services/api';

export default function PlansPage() {
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/superadmin/plans')
      .then((r) => setPlans(r.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="text-slate-500 text-sm">Loading plans...</div>;

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-slate-800">Subscription Plans</h1>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {plans.map((plan) => (
          <div
            key={plan.id}
            className={`bg-white rounded-xl border p-5 space-y-3 ${plan.is_active ? 'border-slate-200' : 'border-slate-100 opacity-60'}`}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-slate-800">{plan.name}</h2>
              <span className={`text-xs px-2 py-0.5 rounded font-medium ${plan.is_active ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-500'}`}>
                {plan.is_active ? 'Active' : 'Inactive'}
              </span>
            </div>

            <p className="text-2xl font-bold text-indigo-700">
              ₹{Number(plan.price).toLocaleString('en-IN')}
            </p>

            <p className="text-xs text-slate-500">
              {plan.duration_months > 0
                ? `${plan.duration_months} month${plan.duration_months > 1 ? 's' : ''}`
                : `${plan.duration_days} days`}
            </p>

            <ul className="text-sm text-slate-600 space-y-1">
              <li>Max staff: <strong>{plan.max_staff_users}</strong></li>
              <li>Max products: <strong>{plan.max_products}</strong></li>
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
