import type { ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { LoadingState } from './components/StateViews';
import { AuthProvider, useAuth, type UserRole } from './context/AuthContext';
import { Portal3DProvider } from './context/Portal3DContext';
import { TimeAtmosphereProvider } from './context/TimeAtmosphereContext';
import { AdminAcademicPage } from './pages/AdminAcademicPage';
import { AdminUsersPage } from './pages/AdminUsersPage';
import { AnnouncementsPage } from './pages/AnnouncementsPage';
import { ClassDetailPage } from './pages/ClassDetailPage';
import { ClassesPage } from './pages/ClassesPage';
import { DashboardPage } from './pages/DashboardPage';
import { LoginPage } from './pages/LoginPage';
import { ProfilePage } from './pages/ProfilePage';
import { QuizTakePage } from './pages/QuizTakePage';
import { RaporPage } from './pages/RaporPage';
import { RekapNilaiPage } from './pages/RekapNilaiPage';

function ProtectedRoute({
  children,
  roles,
}: {
  children: ReactNode;
  roles?: UserRole[];
}) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="mx-auto max-w-md px-4 py-20">
        <LoadingState label="Memuat..." />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/masuk" replace />;
  }

  if (roles && !roles.includes(user.role)) {
    return <Navigate to="/" replace />;
  }

  return <AppShell>{children}</AppShell>;
}

export function App() {
  return (
    <TimeAtmosphereProvider>
      <AuthProvider>
        <Portal3DProvider>
          <BrowserRouter>
            <Routes>
            <Route path="/masuk" element={<LoginPage />} />
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <DashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/kelas"
              element={
                <ProtectedRoute>
                  <ClassesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/kelas/:id"
              element={
                <ProtectedRoute>
                  <ClassDetailPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/kelas/:id/nilai"
              element={
                <ProtectedRoute>
                  <RekapNilaiPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/kuis/:id/kerjakan"
              element={
                <ProtectedRoute roles={['student']}>
                  <QuizTakePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/rapor"
              element={
                <ProtectedRoute>
                  <RaporPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/pengumuman"
              element={
                <ProtectedRoute>
                  <AnnouncementsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/profil"
              element={
                <ProtectedRoute>
                  <ProfilePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/pengguna"
              element={
                <ProtectedRoute roles={['admin']}>
                  <AdminUsersPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/akademik"
              element={
                <ProtectedRoute roles={['admin']}>
                  <AdminAcademicPage />
                </ProtectedRoute>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </Portal3DProvider>
      </AuthProvider>
    </TimeAtmosphereProvider>
  );
}

export default App;
