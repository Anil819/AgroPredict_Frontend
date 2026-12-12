import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { usePermissions } from '@/hooks/usePermissions';
import { hasMinRole } from '@/utils/roles';

/**
 * ProtectedRoute — guards routes behind authentication and optional role checks.
 *
 * Props (all optional):
 *   minRole  {string}  – minimum role required (hierarchy check)
 *   roles    {string[]}– explicit allowed roles list
 *   feature  {string}  – PERMISSIONS key to check
 *   redirect {string}  – where to redirect when denied (default: '/dashboard')
 *
 * Usage in App.jsx:
 *   <Route element={<ProtectedRoute />}>               // auth-only
 *   <Route element={<ProtectedRoute minRole="Admin"/>} // admin-only
 *   <Route element={<ProtectedRoute feature="REPORTS"/>} // feature-gated
 */
const ProtectedRoute = ({ minRole, roles, feature, redirect }) => {
  const { isAuthenticated } = useAuth();
  const { role, can, isAdmin } = usePermissions();

  // 1. Must be authenticated
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  const targetRedirect = redirect || (isAdmin ? '/admin' : '/dashboard');

  // 2. Check role / feature constraint (if any)
  if (feature && !can(feature)) {
    return <Navigate to={targetRedirect} replace />;
  }
  if (minRole && !hasMinRole(role, minRole)) {
    return <Navigate to={targetRedirect} replace />;
  }
  if (roles && roles.length > 0 && !roles.includes(role)) {
    return <Navigate to={targetRedirect} replace />;
  }

  return <Outlet />;
};

export default ProtectedRoute;
