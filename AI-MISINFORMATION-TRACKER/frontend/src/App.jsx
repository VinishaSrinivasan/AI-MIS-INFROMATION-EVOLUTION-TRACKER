import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ClaimProvider } from './context/ClaimContext';
import ProtectedRoute from './components/ProtectedRoute';
import LoginPage from './pages/LoginPage';
import UnauthorizedPage from './pages/UnauthorizedPage';
import AdminDashboard from './pages/admin/AdminDashboard';
import UserDashboard from './pages/user/UserDashboard';
import ClaimDetection from './pages/user/ClaimDetection';
import EvolutionTracker from './pages/user/EvolutionTracker';
import NetworkVisualizer from './pages/user/NetworkVisualizer';
import InfluenceAnalysis from './pages/user/InfluenceAnalysis';
import ReportsExport from './pages/user/ReportsExport';

// Smart Root Redirect based on user authentication and role
const RootRedirect = () => {
  const { isAuthenticated, role, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0a0d14] text-gray-400 font-mono text-sm">
        Initializing Misinformation Tracker...
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (role === 'admin') {
    return <Navigate to="/admin/dashboard" replace />;
  }

  return <Navigate to="/dashboard" replace />;
};

function App() {
  return (
    <AuthProvider>
      <ClaimProvider>
        <BrowserRouter>
          <Routes>
            {/* Public Routes */}
            <Route path="/login" element={<LoginPage />} />
            <Route path="/admin/login" element={<LoginPage defaultPortal="admin" />} />
            <Route path="/researcher/login" element={<LoginPage defaultPortal="researcher" />} />
            <Route path="/unauthorized" element={<UnauthorizedPage />} />

            {/* Root Smart Redirect */}
            <Route path="/" element={<RootRedirect />} />

            {/* Protected Admin Routes (Admin ONLY) */}
            <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
              <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
              <Route path="/admin/dashboard" element={<AdminDashboard initialView="dashboard" />} />
              <Route path="/admin/audits" element={<AdminDashboard initialView="audits" />} />
              <Route path="/admin/clusters" element={<AdminDashboard initialView="clusters" />} />
              <Route path="/admin/credibility" element={<AdminDashboard initialView="credibility" />} />
              <Route path="/admin/pipeline" element={<AdminDashboard initialView="pipeline" />} />
            </Route>

            {/* Protected Research Intelligence Routes (User & Admin) */}
            <Route element={<ProtectedRoute allowedRoles={['user', 'admin']} />}>
              <Route path="/dashboard" element={<UserDashboard />} />
              <Route path="/user/dashboard" element={<Navigate to="/dashboard" replace />} />
              <Route path="/detection" element={<ClaimDetection />} />
              <Route path="/evolution" element={<EvolutionTracker />} />
              <Route path="/network" element={<InfluenceAnalysis />} />
              <Route path="/influence" element={<InfluenceAnalysis />} />
              <Route path="/reports" element={<ReportsExport />} />
              <Route path="/credibility" element={<ReportsExport initialTab="credibility" />} />
            </Route>

            {/* Fallback */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </ClaimProvider>
    </AuthProvider>
  );
}

export default App;
