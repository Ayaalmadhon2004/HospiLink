import { Routes, Route, Navigate } from 'react-router-dom';
import { lazy ,Suspense } from 'react';
import { useTranslation } from 'react-i18next';
import { Toaster } from 'sonner';

// Named exports → wrap with default via .then()
const LoginPage = lazy(() => import('./pages/LoginPage').then(m => ({ default: m.LoginPage })));
const Dashboard = lazy(() => import('./pages/Dashboard'));
import { ErrorBoundary } from './components/ErrorBoundary';
import { PrivateRoute } from './components/PrivateRoute';
import { BackendWarmupBanner } from './components/BackendWarmupBanner';
import { AppLayout } from './components/Layout/AppLayout';
import { ROUTE_ROLES } from './configs/permissions';
const SignupPage = lazy(() => import('./pages/SignupPage').then(m => ({ default: m.SignupPage })));
const ForgotPasswordPage = lazy(() => import('./pages/ForgotPasswordPage').then(m => ({ default: m.ForgotPasswordPage })));
const ResetPasswordPage = lazy(() => import('./pages/ResetPasswordPage').then(m => ({ default: m.ResetPasswordPage })));
const VerifyEmailPage = lazy(() => import('./pages/VerifyEmailPage').then(m => ({ default: m.VerifyEmailPage })));
const PatientsPage = lazy(() => import('./pages/PatientsPage').then(m => ({ default: m.PatientsPage })));
const PatientDetailPage = lazy(() => import('./pages/PatientDetailPage').then(m => ({ default: m.PatientDetailPage })));
const EditPatientPage = lazy(() => import('./pages/EditPatientPage').then(m => ({ default: m.EditPatientPage })));
const Beds = lazy(() => import('./pages/Beds'));
const VitalsMonitorPage = lazy(() => import('./pages/VitalsMonitorPage').then(m => ({ default: m.VitalsMonitorPage })));
const AppointmentsPage = lazy(() => import('./pages/AppointmentsPage').then(m => ({ default: m.AppointmentsPage })));
const DispatchDashboard = lazy(() => import('./pages/DispatchDashboard'));
const IncidentsPage = lazy(() => import('./pages/IncidentsPage').then(m => ({ default: m.IncidentsPage })));
const StaffDirectoryPage = lazy(() => import('./pages/StaffDirectoryPage').then(m => ({ default: m.StaffDirectoryPage })));
const StockMovementsPage = lazy(() => import('./pages/StockMovementsPage').then(m => ({ default: m.StockMovementsPage })));
const PharmacyPage = lazy(() => import('./pages/PharmacyPage').then(m => ({ default: m.PharmacyPage })));
const BillingPage = lazy(() => import('./pages/BillingPage').then(m => ({ default: m.BillingPage })));
const InvoiceDetailPage = lazy(() => import('./pages/InvoiceDetailPage').then(m => ({ default: m.InvoiceDetailPage })));
const UsersPage = lazy(() => import('./pages/UsersPage').then(m => ({ default: m.UsersPage })));
const AuditLogsPage = lazy(() => import('./pages/AuditLogsPage').then(m => ({ default: m.AuditLogsPage })));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage').then(m => ({ default: m.NotFoundPage })));

function App() {
  const { t } = useTranslation();
  return (
    <ErrorBoundary>
    <Toaster
      position="top-right"
      richColors
      closeButton
      containerAriaLabel={t('common.notifications')}
      toastOptions={{ closeButtonAriaLabel: t('common.close') }}
    />
    <BackendWarmupBanner />
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-clinic-bg">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-4 border-teal-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-gray-500 text-sm">{t('common.loading')}</p>
        </div>
      </div>
    }>
      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />

        {/* Public Routes */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/verify-email" element={<VerifyEmailPage />} />

        {/* Signed-in sections share the sidebar layout; the URL is the only navigation state */}
        <Route element={<PrivateRoute><AppLayout /></PrivateRoute>}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/patients" element={<PrivateRoute allowedRoles={ROUTE_ROLES['/patients']}><PatientsPage /></PrivateRoute>} />
          <Route path="/beds" element={<Beds />} />
          <Route path="/staff" element={<PrivateRoute allowedRoles={ROUTE_ROLES['/staff']}><StaffDirectoryPage /></PrivateRoute>} />
          <Route path="/appointments" element={<PrivateRoute allowedRoles={ROUTE_ROLES['/appointments']}><AppointmentsPage /></PrivateRoute>} />
          <Route path="/vitals" element={<PrivateRoute allowedRoles={ROUTE_ROLES['/vitals']}><VitalsMonitorPage /></PrivateRoute>} />
          <Route path="/incidents" element={<IncidentsPage />} />
          <Route path="/dispatch" element={<PrivateRoute allowedRoles={ROUTE_ROLES['/dispatch']}><DispatchDashboard /></PrivateRoute>} />
          <Route path="/pharmacy/movements" element={<PrivateRoute allowedRoles={ROUTE_ROLES['/pharmacy/movements']}><StockMovementsPage /></PrivateRoute>} />
          <Route path="/pharmacy" element={<PrivateRoute allowedRoles={ROUTE_ROLES['/pharmacy']}><PharmacyPage /></PrivateRoute>} />
          <Route path="/billing" element={<PrivateRoute allowedRoles={ROUTE_ROLES['/billing']}><BillingPage /></PrivateRoute>} />
          <Route path="/billing/:id" element={<PrivateRoute allowedRoles={ROUTE_ROLES['/billing']}><InvoiceDetailPage /></PrivateRoute>} />
          <Route path="/users" element={<PrivateRoute allowedRoles={ROUTE_ROLES['/users']}><UsersPage /></PrivateRoute>} />
          <Route path="/audit-logs" element={<PrivateRoute allowedRoles={ROUTE_ROLES['/audit-logs']}><AuditLogsPage /></PrivateRoute>} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>

        {/* Full-page patient screens (own header, no sidebar) */}
        <Route path="/patients/:id" element={<PrivateRoute allowedRoles={ROUTE_ROLES['/patients']}><PatientDetailPage /></PrivateRoute>} />
        <Route path="/patients/:id/edit" element={<PrivateRoute allowedRoles={ROUTE_ROLES['/patients']}><EditPatientPage /></PrivateRoute>} />
      </Routes>
    </Suspense>
    </ErrorBoundary>
  );
}

export default App;