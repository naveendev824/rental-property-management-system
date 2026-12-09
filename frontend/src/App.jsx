import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom'
import { AuthProvider, homeForRole, useAuth } from './context/AuthContext'
import { ToastProvider } from './context/ToastContext'
import { DashboardLayout } from './components/layout/DashboardLayout'
import { FullPageLoader } from './components/common'
import { LoginPage, RegisterPage } from './pages/auth/AuthPages'
import { AdminDashboard } from './pages/admin/AdminDashboard'
import { AdminUsers } from './pages/admin/AdminUsers'
import { OwnerDashboard } from './pages/owner/OwnerDashboard'
import { PropertiesPage } from './pages/owner/PropertiesPage'
import { TenantsPage } from './pages/owner/TenantsPage'
import { AgreementsPage } from './pages/owner/AgreementsPage'
import { PaymentsPage } from './pages/shared/PaymentsPage'
import { MaintenancePage } from './pages/shared/MaintenancePage'
import { TenantDashboard } from './pages/tenant/TenantDashboard'
import { TenantAgreements } from './pages/tenant/TenantAgreements'
import { NotFoundPage } from './pages/shared/NotFoundPage'

function HomeRedirect() {
  const { user, loading } = useAuth()
  if (loading) return <FullPageLoader />
  return <Navigate to={user ? homeForRole(user.role) : '/login'} replace />
}

function ProtectedRoute() {
  const { user, loading } = useAuth()
  if (loading) return <FullPageLoader />
  return user ? <Outlet /> : <Navigate to="/login" replace />
}

function RoleRoute({ role }) {
  const { user } = useAuth()
  if (user?.role !== role) {
    return <Navigate to={homeForRole(user?.role)} replace />
  }
  return <Outlet />
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<HomeRedirect />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<DashboardLayout />}>
          <Route element={<RoleRoute role="Admin" />}>
            <Route path="/admin" element={<AdminDashboard />} />
            <Route path="/admin/users" element={<AdminUsers />} />
          </Route>
          <Route element={<RoleRoute role="Owner" />}>
            <Route path="/owner" element={<OwnerDashboard />} />
            <Route path="/owner/properties" element={<PropertiesPage />} />
            <Route path="/owner/tenants" element={<TenantsPage />} />
            <Route path="/owner/agreements" element={<AgreementsPage />} />
            <Route path="/owner/payments" element={<PaymentsPage />} />
            <Route path="/owner/maintenance" element={<MaintenancePage />} />
          </Route>
          <Route element={<RoleRoute role="Tenant" />}>
            <Route path="/tenant" element={<TenantDashboard />} />
            <Route path="/tenant/agreements" element={<TenantAgreements />} />
            <Route path="/tenant/payments" element={<PaymentsPage />} />
            <Route path="/tenant/maintenance" element={<MaintenancePage />} />
          </Route>
        </Route>
      </Route>
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </ToastProvider>
    </AuthProvider>
  )
}
