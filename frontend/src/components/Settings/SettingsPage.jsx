import { useEffect, useState } from 'react';
import { toast } from 'react-hot-toast';
import api from '../../services/api';

export default function SettingsPage() {
  const [settings, setSettings] = useState({});
  const [password, setPassword] = useState({ current: '', new: '', confirm: '' });
  const [loading, setLoading] = useState(false);
  const [pwLoading, setPwLoading] = useState(false);

  useEffect(() => {
    api.get('/settings').then((r) => setSettings(r.data));
  }, []);

  const setSetting = (k) => (e) => setSettings((p) => ({ ...p, [k]: e.target.value }));

  const saveSettings = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.put('/settings', settings);
      toast.success('Settings saved');
    } catch { toast.error('Failed to save'); }
    finally { setLoading(false); }
  };

  const changePassword = async (e) => {
    e.preventDefault();
    if (password.new !== password.confirm) { toast.error('Passwords do not match'); return; }
    setPwLoading(true);
    try {
      await api.put('/auth/me/password', { currentPassword: password.current, newPassword: password.new });
      toast.success('Password changed');
      setPassword({ current: '', new: '', confirm: '' });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed');
    } finally { setPwLoading(false); }
  };

  return (
    <div className="space-y-6 max-w-lg">
      <h1 className="text-xl font-bold text-slate-800">Settings</h1>

      <form onSubmit={saveSettings} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <h2 className="text-sm font-semibold text-slate-700">Shop Information</h2>
        {[
          ['shop_name', 'Shop Name', 'text'],
          ['shop_address', 'Address', 'text'],
          ['shop_phone', 'Phone', 'text'],
          ['near_expiry_days', 'Near-Expiry Alert (days)', 'number'],
        ].map(([key, label, type]) => (
          <div key={key}>
            <label className="block text-xs font-medium text-slate-600 mb-1">{label}</label>
            <input type={type} value={settings[key] || ''} onChange={setSetting(key)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
          </div>
        ))}
        <button type="submit" disabled={loading} className="px-4 py-2 text-sm bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white rounded-lg">
          {loading ? 'Saving…' : 'Save Settings'}
        </button>
      </form>

      <form onSubmit={changePassword} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <h2 className="text-sm font-semibold text-slate-700">Change Password</h2>
        {[
          ['current', 'Current Password'],
          ['new', 'New Password'],
          ['confirm', 'Confirm New Password'],
        ].map(([key, label]) => (
          <div key={key}>
            <label className="block text-xs font-medium text-slate-600 mb-1">{label}</label>
            <input type="password" value={password[key]} onChange={(e) => setPassword((p) => ({ ...p, [key]: e.target.value }))} required
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
          </div>
        ))}
        <button type="submit" disabled={pwLoading} className="px-4 py-2 text-sm bg-slate-700 hover:bg-slate-800 disabled:opacity-60 text-white rounded-lg">
          {pwLoading ? 'Updating…' : 'Change Password'}
        </button>
      </form>
    </div>
  );
}
