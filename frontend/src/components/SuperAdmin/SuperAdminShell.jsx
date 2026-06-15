import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import { FiGrid, FiUsers, FiList, FiLogOut, FiAlertCircle } from 'react-icons/fi';
import { useAuthStore } from '../../store/authStore';
import api from '../../services/api';

const navItems = [
  { to: '/superadmin/dashboard', icon: FiGrid, label: 'Dashboard' },
  { to: '/superadmin/companies', icon: FiUsers, label: 'Companies' },
  { to: '/superadmin/plans', icon: FiList, label: 'Plans' },
];

export default function SuperAdminShell() {
  const clearAuth = useAuthStore((s) => s.clearAuth);
  const user = useAuthStore((s) => s.user);
  const navigate = useNavigate();

  const handleLogout = async () => {
    try {
      await api.post('/auth/logout');
    } catch {}
    clearAuth();
    navigate('/login');
    toast.success('Logged out');
  };

  return (
    <div className="flex min-h-screen bg-slate-50">
      <aside className="w-60 bg-indigo-900 text-slate-100 flex flex-col h-screen fixed left-0 top-0">
        <div className="px-6 py-5 border-b border-indigo-800">
          <div className="flex items-center gap-2">
            <FiAlertCircle size={22} className="text-indigo-300" />
            <div>
              <p className="font-bold text-white leading-tight">MediShop</p>
              <p className="text-xs text-indigo-300">Super Admin</p>
            </div>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {navItems.map(({ to, icon: Icon, label }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors ${
                  isActive
                    ? 'bg-indigo-600 text-white'
                    : 'text-indigo-200 hover:bg-indigo-800 hover:text-white'
                }`
              }
            >
              <Icon size={16} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-indigo-800 px-4 py-3">
          <p className="text-sm font-medium text-white truncate">{user?.name}</p>
          <p className="text-xs text-indigo-300 truncate mb-2">{user?.email}</p>
          <button
            onClick={handleLogout}
            className="flex items-center gap-2 text-xs text-indigo-300 hover:text-white transition-colors"
          >
            <FiLogOut size={14} />
            Sign out
          </button>
        </div>
      </aside>

      <main className="flex-1 ml-60 p-6">
        <Outlet />
      </main>
    </div>
  );
}
