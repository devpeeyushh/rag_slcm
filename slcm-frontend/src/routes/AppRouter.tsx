import { Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from '@/components/layout';
import {
  AdminDocumentsPage,
  ChatPage,
  DashboardPage,
  LoginPage,
  NotFoundPage,
} from '@/pages';
import { AdminRouteGuard } from './AdminRouteGuard';

export function AppRouter() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route path="/login" element={<LoginPage />} />

      <Route element={<AppShell />}>
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/chat" element={<ChatPage />} />
        <Route path="/chat/:id" element={<ChatPage />} />
        <Route
          path="/admin/documents"
          element={
            <AdminRouteGuard>
              <AdminDocumentsPage />
            </AdminRouteGuard>
          }
        />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
