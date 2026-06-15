import { NavLink, useNavigate } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import {
  FiGrid, FiPackage, FiTruck, FiShoppingCart, FiFileText,
  FiBarChart2, FiSettings, FiLogOut, FiAlertTriangle, FiUsers, FiList,
} from 'react-icons/fi';
import { useAuthStore } from '../../store/authStore';
import { useAlertStore } from '../../store/alertStore';
import api from '../../services/api';

const baseNavItems = [
  { to: '/dashboard', icon: FiGrid, label: 'Dashboard' },
  { to: '/products', icon: FiPackage, label: 'Products' },
  { to: '/suppliers', icon: FiTruck, label: 'Suppliers' },
  { to: '/purchase-orders', icon: FiShoppingCart, label: 'Purchase Orders' },
  { to: '/billing', icon: FiFileText, label: 'Billing' },
  { to: '/invoices', icon: FiList, label: 'Invoices' },
  { to: '/reports', icon: FiBarChart2, label: 'Reports' },
  { to: '/settings', icon: FiSettings, label: 'Settings' },
];

const adminNavItems = [
  { to: '/users', icon: FiUsers, label: 'Users' },
];

export default function Sidebar() {
  const clearAuth = useAuthStore((s) => s.clearAuth);
  const user = useAuthStore((s) => s.user);
  const { lowStockCount, nearExpiryCount } = useAlertStore();
  const navigate = useNavigate();

  const navItems = user?.role === 'admin'
    ? [...baseNavItems, ...adminNavItems]
    : baseNavItems;

  const alertCount = lowStockCount + nearExpiryCount;

  const handleLogout = async () => {
    try {
      await api.post('/auth/logout');
    } catch {}
    clearAuth();
    navigate('/login');
    toast.success('Logged out');
  };

  return (
    <aside className="w-60 bg-slate-800 text-slate-100 flex flex-col h-screen fixed left-0 top-0">
      {/* Logo */}
      <div className="px-6 py-5 border-b border-slate-700">
        <div className="flex items-center gap-2">
          <span className="text-2xl">💊</span>
          <div>
            <p className="font-bold text-white leading-tight">MediStock</p>
            <p className="text-xs text-slate-400">Inventory System</p>
          </div>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {navItems.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors ${
                isActive
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-300 hover:bg-slate-700 hover:text-white'
              }`
            }
          >
            <Icon size={16} />
            <span>{label}</span>
            {label === 'Reports' && alertCount > 0 && (
              <span className="ml-auto bg-red-500 text-white text-xs rounded-full px-1.5 py-0.5 leading-none">
                {alertCount}
              </span>
            )}
          </NavLink>
        ))}
      </nav>

      {/* Alert summary */}
      {alertCount > 0 && (
        <div className="mx-3 mb-3 bg-amber-900/40 border border-amber-700 rounded-lg px-3 py-2 text-xs text-amber-200">
          <FiAlertTriangle className="inline mr-1" />
          {nearExpiryCount > 0 && <span>{nearExpiryCount} near expiry</span>}
          {nearExpiryCount > 0 && lowStockCount > 0 && <span className="mx-1">·</span>}
          {lowStockCount > 0 && <span>{lowStockCount} low stock</span>}
        </div>
      )}

      {/* User */}
      <div className="border-t border-slate-700 px-4 py-3">
        <p className="text-sm font-medium text-white truncate">{user?.name}</p>
        <p className="text-xs text-slate-400 truncate mb-2">{user?.email}</p>
        <button
          onClick={handleLogout}
          className="flex items-center gap-2 text-xs text-slate-400 hover:text-white transition-colors"
        >
          <FiLogOut size={14} />
          Sign out
        </button>
      </div>
    </aside>
  );
}
