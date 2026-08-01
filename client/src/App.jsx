import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { SocketProvider } from './contexts/SocketContext';
import { QueueProvider } from './contexts/QueueContext';

import { MainLayout } from './components/layout/MainLayout';
import { ProtectedRoute } from './components/protection/ProtectedRoute';
import { RoleGuard } from './components/protection/RoleGuard';

import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { CustomerPortal } from './pages/customer/CustomerPortal';
import { StaffDashboard } from './pages/staff/StaffDashboard';
import { AdminDashboard } from './pages/admin/AdminDashboard';
import { LiveDisplayPage } from './pages/display/LiveDisplayPage';
import { AnalyticsDashboard } from './pages/analytics/AnalyticsDashboard';
import { NotFoundPage } from './pages/NotFoundPage';

export default function App() {
  return (
    <AuthProvider>
      <SocketProvider>
        <QueueProvider>
          <MainLayout>
            <Routes>
              {/* Public Auth Routes */}
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />

              {/* Customer Portal Route */}
              <Route
                path="/customer"
                element={
                  <ProtectedRoute>
                    <CustomerPortal />
                  </ProtectedRoute>
                }
              />

              {/* Staff Counter Dashboard Route */}
              <Route
                path="/staff"
                element={
                  <ProtectedRoute>
                    <RoleGuard allowedRoles={['staff', 'manager', 'admin']}>
                      <StaffDashboard />
                    </RoleGuard>
                  </ProtectedRoute>
                }
              />

              {/* Analytics Portal Route */}
              <Route
                path="/analytics"
                element={
                  <ProtectedRoute>
                    <RoleGuard allowedRoles={['staff', 'manager', 'admin']}>
                      <AnalyticsDashboard />
                    </RoleGuard>
                  </ProtectedRoute>
                }
              />

              {/* Admin Dashboard Route */}
              <Route
                path="/admin"
                element={
                  <ProtectedRoute>
                    <RoleGuard allowedRoles={['admin']}>
                      <AdminDashboard />
                    </RoleGuard>
                  </ProtectedRoute>
                }
              />

              {/* Public TV Live Display Route */}
              <Route path="/display" element={<LiveDisplayPage />} />

              {/* Home & Catch-All */}
              <Route path="/" element={<Navigate to="/customer" replace />} />
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </MainLayout>
        </QueueProvider>
      </SocketProvider>
    </AuthProvider>
  );
}
