import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { useAuthStore } from './store/authStore';
import { injectAuthStore } from './services/api';
import AppShell from './components/Layout/AppShell';
import LoginPage from './components/Auth/LoginPage';
import RegisterPage from './components/Auth/RegisterPage';
import ForgotPasswordPage from './components/Auth/ForgotPasswordPage';
import ResetPasswordPage from './components/Auth/ResetPasswordPage';
import UserManagementPage from './components/Users/UserManagementPage';
import DashboardPage from './components/Dashboard/DashboardPage';
import ProductsPage from './components/Products/ProductsPage';
import ProductDetailPage from './components/Products/ProductDetailPage';
import SuppliersPage from './components/Suppliers/SuppliersPage';
import PurchaseOrdersPage from './components/PurchaseOrders/PurchaseOrdersPage';
import CreatePOPage from './components/PurchaseOrders/CreatePOPage';
import PODetailPage from './components/PurchaseOrders/PODetailPage';
import BillingPage from './components/Billing/BillingPage';
import InvoicesListPage from './components/Invoices/InvoicesListPage';
import InvoiceDetailPage from './components/Invoices/InvoiceDetailPage';
import ReportsPage from './components/Reports/ReportsPage';
import SettingsPage from './components/Settings/SettingsPage';
import SuperAdminShell from './components/SuperAdmin/SuperAdminShell';
import SuperAdminDashboard from './components/SuperAdmin/SuperAdminDashboard';
import CompaniesListPage from './components/SuperAdmin/CompaniesListPage';
import CreateCompanyPage from './components/SuperAdmin/CreateCompanyPage';
import CompanyDetailPage from './components/SuperAdmin/CompanyDetailPage';
import PlansPage from './components/SuperAdmin/PlansPage';

// Inject auth store into Axios interceptor (avoids circular imports)
injectAuthStore(useAuthStore);

function PrivateRoute({ children }) {
  const user = useAuthStore((s) => s.user);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (user?.role === 'superadmin') return <Navigate to="/superadmin/dashboard" replace />;
  return children;
}

function AdminRoute({ children }) {
  const user = useAuthStore((s) => s.user);
  if (!user) return <Navigate to="/login" replace />;
  return user.role === 'admin' ? children : <Navigate to="/dashboard" replace />;
}

function SuperAdminRoute({ children }) {
  const user = useAuthStore((s) => s.user);
  if (!user) return <Navigate to="/login" replace />;
  return user.role === 'superadmin' ? children : <Navigate to="/dashboard" replace />;
}

export default function App() {
  return (
    <BrowserRouter>
      <Toaster position="top-right" toastOptions={{ duration: 3000 }} />
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password/:token" element={<ResetPasswordPage />} />
        <Route
          path="/"
          element={
            <PrivateRoute>
              <AppShell />
            </PrivateRoute>
          }
        >
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="dashboard" element={<DashboardPage />} />
          <Route path="products" element={<ProductsPage />} />
          <Route path="products/:id" element={<ProductDetailPage />} />
          <Route path="suppliers" element={<SuppliersPage />} />
          <Route path="purchase-orders" element={<PurchaseOrdersPage />} />
          <Route path="purchase-orders/new" element={<CreatePOPage />} />
          <Route path="purchase-orders/:id" element={<PODetailPage />} />
          <Route path="billing" element={<BillingPage />} />
          <Route path="billing/:id" element={<InvoiceDetailPage />} />
          <Route path="invoices" element={<InvoicesListPage />} />
          <Route path="invoices/:id" element={<InvoiceDetailPage />} />
          <Route path="reports" element={<ReportsPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="users" element={<AdminRoute><UserManagementPage /></AdminRoute>} />
        </Route>
        <Route
          path="/superadmin"
          element={
            <SuperAdminRoute>
              <SuperAdminShell />
            </SuperAdminRoute>
          }
        >
          <Route index element={<Navigate to="/superadmin/dashboard" replace />} />
          <Route path="dashboard" element={<SuperAdminDashboard />} />
          <Route path="companies" element={<CompaniesListPage />} />
          <Route path="companies/new" element={<CreateCompanyPage />} />
          <Route path="companies/:id" element={<CompanyDetailPage />} />
          <Route path="plans" element={<PlansPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
