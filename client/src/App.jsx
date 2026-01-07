import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import LandingPage from './pages/LandingPage';
import AdminDashboard from './pages/AdminDashboard';
import SalesDashboard from './pages/SalesDashboard';
import OpsDashboard from './pages/OpsDashboard';
import AccountsDashboard from './pages/AccountsDashboard';
import ProtectedRoute from './components/ProtectedRoute';

function App() {
  return (
    <AuthProvider>
      <Router>
        <div className="min-h-screen bg-gray-50">
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route 
              path="/dashboard/admin" 
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <AdminDashboard />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/dashboard/sales" 
              element={
                <ProtectedRoute allowedRoles={['SALES']}>
                  <SalesDashboard />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/dashboard/ops" 
              element={
                <ProtectedRoute allowedRoles={['OPS']}>
                  <OpsDashboard />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/dashboard/accounts" 
              element={
                <ProtectedRoute allowedRoles={['ACCOUNTS']}>
                  <AccountsDashboard />
                </ProtectedRoute>
              } 
            />
            {/* Note: Do not capture /uploads/* in the client router; these are served by the backend */}
          </Routes>
        </div>
      </Router>
    </AuthProvider>
  );
}

export default App;