import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import { ToastProvider } from './context/ToastContext.jsx';
import { AdminLayout } from './components/AdminLayout.jsx';

import { LandingPage } from './pages/LandingPage.jsx';
import { CustomerPortalPage } from './pages/CustomerPortalPage.jsx';
import { AdminLoginPage } from './pages/AdminLoginPage.jsx';

import { DashboardPage } from './pages/admin/DashboardPage.jsx';
import { CustomersPage } from './pages/admin/CustomersPage.jsx';
import { CustomerDetailPage } from './pages/admin/CustomerDetailPage.jsx';
import { InventoryPage } from './pages/admin/InventoryPage.jsx';
import { NewRentalPage } from './pages/admin/NewRentalPage.jsx';
import { RentalsPage } from './pages/admin/RentalsPage.jsx';
import { ReturnsPage } from './pages/admin/ReturnsPage.jsx';
import { PaymentsPage } from './pages/admin/PaymentsPage.jsx';
import { AnalyticsPage } from './pages/admin/AnalyticsPage.jsx';
import { SettingsPage } from './pages/admin/SettingsPage.jsx';

function RequireAdminRoute({ children }) {
  const { admin, loadingAdmin } = useAuth();
  if (loadingAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm text-slate-500">
        Verifying administrator session...
      </div>
    );
  }
  if (!admin) {
    return <Navigate to="/admin/login" replace />;
  }
  return children;
}

export function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            {/* Public Customer Landing & Portal */}
            <Route path="/" element={<LandingPage />} />
            <Route path="/customer" element={<CustomerPortalPage />} />

            {/* Separate Protected Admin Login */}
            <Route path="/admin/login" element={<AdminLoginPage />} />

            {/* Protected Admin Dashboard Routes */}
            <Route
              path="/admin"
              element={
                <RequireAdminRoute>
                  <AdminLayout />
                </RequireAdminRoute>
              }
            >
              <Route index element={<DashboardPage />} />
              <Route path="customers" element={<CustomersPage />} />
              <Route path="customers/:id" element={<CustomerDetailPage />} />
              <Route path="inventory" element={<InventoryPage />} />
              <Route path="rentals/new" element={<NewRentalPage />} />
              <Route path="rentals" element={<RentalsPage />} />
              <Route path="returns" element={<ReturnsPage />} />
              <Route path="payments" element={<PaymentsPage />} />
              <Route path="analytics" element={<AnalyticsPage />} />
              <Route path="settings" element={<SettingsPage />} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
}

export default App;
