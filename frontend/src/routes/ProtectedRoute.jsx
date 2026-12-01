import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function ProtectedRoute({ requiredRole, requiredPermiso }) {
  const { isAuthenticated, hasRole, hasPermiso, authLoading, rutaInicialAdmin } = useAuth();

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
    return <Navigate to={rutaInicialAdmin()} replace />;
  }

  if (requiredRole && !hasRole(requiredRole)) {
    return <Navigate to={rutaInicialAdmin()} replace />;
  }

  return <Outlet />;
}
