import { Routes, Route, Navigate } from 'react-router-dom';
import { useAppSelector } from './store/hooks';
import { AuthLayout } from './components/layouts/AuthLayout';
import { DashboardLayout } from './components/layouts/DashboardLayout';
import { LoginPage } from './pages/auth/LoginPage';
import { MFAPage } from './pages/auth/MFAPage';
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage';
import { ResetPasswordPage } from './pages/auth/ResetPasswordPage';
import { DashboardPage } from './pages/dashboard/DashboardPage';
import { AttendancePage } from './pages/attendance/AttendancePage';
import { AttendanceHistoryPage } from './pages/attendance/AttendanceHistoryPage';
import { StudentsPage } from './pages/students/StudentsPage';
import { StaffPage } from './pages/staff/StaffPage';
import { ClassesPage } from './pages/school/ClassesPage';
import { DevicesPage } from './pages/devices/DevicesPage';
import { ReportsPage } from './pages/reports/ReportsPage';
import { LeavesPage } from './pages/leaves/LeavesPage';
import { HolidaysPage } from './pages/holidays/HolidaysPage';
import { UsersPage } from './pages/users/UsersPage';
import { AuditLogsPage } from './pages/platform/AuditLogsPage';
import { TenantsPage } from './pages/platform/TenantsPage';
import { SchoolsPage } from './pages/school/SchoolsPage';
import { SettingsPage } from './pages/settings/SettingsPage';
import { ProfilePage } from './pages/profile/ProfilePage';
import { NotificationsPage } from './pages/notifications/NotificationsPage';
import { AnalyticsPage } from './pages/analytics/AnalyticsPage';
import { ImportExportPage } from './pages/import-export/ImportExportPage';
import { ProtectedRoute } from './components/auth/ProtectedRoute';

function App() {
  return (
    <div>
      <Routes>
        {/* Auth routes */}
        <Route element={<AuthLayout />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/mfa" element={<MFAPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
        </Route>

        {/* Protected routes */}
        <Route element={<ProtectedRoute />}>
          <Route element={<DashboardLayout />}>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/attendance" element={<AttendancePage />} />
            <Route path="/attendance/history" element={<AttendanceHistoryPage />} />
            <Route path="/analytics" element={<AnalyticsPage />} />
            <Route path="/students" element={<StudentsPage />} />
            <Route path="/staff" element={<StaffPage />} />
            <Route path="/classes" element={<ClassesPage />} />
            <Route path="/devices" element={<DevicesPage />} />
            <Route path="/reports" element={<ReportsPage />} />
            <Route path="/leaves" element={<LeavesPage />} />
            <Route path="/holidays" element={<HolidaysPage />} />
            <Route path="/users" element={<UsersPage />} />
            <Route path="/audit-logs" element={<AuditLogsPage />} />
            <Route path="/schools" element={<SchoolsPage />} />
            <Route path="/tenants" element={<TenantsPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/notifications" element={<NotificationsPage />} />
            <Route path="/import-export" element={<ImportExportPage />} />
          </Route>
        </Route>
      </Routes>
    </div>
  );
}

export default App;
