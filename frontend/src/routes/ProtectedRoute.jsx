import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function ProtectedRoute({ requiredRole, requiredPermiso }) {
  const { isAuthenticated, hasRole, hasPermiso, authLoading } = useAuth();

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100 text-sm text-slate-600">
        Verificando sesión…
      </div>
    );
  }

  if (!isAuthenticated()) {
    return <Navigate to="/login" replace />;
  }

  if (requiredPermiso && !hasPermiso(requiredPermiso)) {
    console.warn('[ProtectedRoute] Acceso denegado', {
      ruta: window.location.pathname,
      permiso: requiredPermiso,
    });
    return <Navigate to="/admin" replace />;
  }

  if (requiredRole && !hasRole(requiredRole)) {
    console.warn('[ProtectedRoute] Acceso denegado', {
      ruta: window.location.pathname,
      requerido: requiredRole,
    });
    return <Navigate to="/admin" replace />;
  }

  return <Outlet />;
}
