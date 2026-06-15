import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import api from '../../services/api';
import { useAuthStore } from '../../store/authStore';

export default function RegisterPage() {
  const [form, setForm] = useState({
    shopName: '', shopAddress: '', shopPhone: '',
    name: '', email: '', password: '', confirmPassword: '', phone: '',
  });
  const [loading, setLoading] = useState(false);
  const setAuth = useAuthStore((s) => s.setAuth);
  const navigate = useNavigate();

  const set = (k) => (e) => setForm((p) => ({ ...p, [k]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (form.password !== form.confirmPassword) {
      toast.error('Passwords do not match');
      return;
    }
    if (form.password.length < 8) {
      toast.error('Password must be at least 8 characters');
      return;
    }
    setLoading(true);
    try {
      const res = await api.post('/auth/register', {
        shopName: form.shopName,
        shopAddress: form.shopAddress,
        shopPhone: form.shopPhone,
        name: form.name,
        email: form.email,
        password: form.password,
        phone: form.phone,
      });
      setAuth(res.data.accessToken, res.data.user);
      toast.success('Shop registered! Welcome to MediStock.');
      navigate('/dashboard');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 flex items-center justify-center py-10">
      <div className="bg-white rounded-2xl shadow-lg p-8 w-full max-w-md">
        <div className="text-center mb-6">
          <div className="text-4xl mb-2">💊</div>
          <h1 className="text-2xl font-bold text-slate-800">Register Your Shop</h1>
          <p className="text-slate-500 text-sm mt-1">Create a new MediStock account</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Shop details */}
          <div>
            <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-3">Shop Information</h2>
            <div className="space-y-3">
              <Field label="Shop Name *" type="text" value={form.shopName} onChange={set('shopName')} placeholder="Green Valley Pharmacy" required />
              <Field label="Address" type="text" value={form.shopAddress} onChange={set('shopAddress')} placeholder="123 Main Street" />
              <Field label="Phone" type="tel" value={form.shopPhone} onChange={set('shopPhone')} placeholder="+91 98765 43210" />
            </div>
          </div>

          <hr className="border-slate-200" />

          {/* Admin account */}
          <div>
            <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-3">Admin Account</h2>
            <div className="space-y-3">
              <Field label="Your Name *" type="text" value={form.name} onChange={set('name')} placeholder="Dr. Ramesh Kumar" required />
              <Field label="Email *" type="email" value={form.email} onChange={set('email')} placeholder="admin@pharmacy.com" required />
              <Field label="Phone" type="tel" value={form.phone} onChange={set('phone')} placeholder="+91 98765 43210" />
              <Field label="Password *" type="password" value={form.password} onChange={set('password')} placeholder="Min. 8 characters" required />
              <Field label="Confirm Password *" type="password" value={form.confirmPassword} onChange={set('confirmPassword')} placeholder="••••••••" required />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-medium py-2.5 rounded-lg transition-colors"
          >
            {loading ? 'Creating account…' : 'Create Shop & Account'}
          </button>

          <p className="text-center text-sm text-slate-500">
            Already have an account?{' '}
            <Link to="/login" className="text-blue-600 hover:underline font-medium">Sign in</Link>
          </p>
        </form>
      </div>
    </div>
  );
}

function Field({ label, ...props }) {
  return (
    <div>
      <label className="block text-sm font-medium text-slate-700 mb-1">{label}</label>
      <input
        {...props}
        className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
      />
    </div>
  );
}
