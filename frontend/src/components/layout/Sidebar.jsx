import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

const STORAGE_BASE_URL = 'http://localhost:8001/storage/';

const linkClass = ({ isActive }) =>
  `block rounded-md px-3 py-2 text-sm font-medium transition ${
    isActive ? 'theme-primary' : 'text-slate-700 hover:bg-slate-100'
  }`;

export default function Sidebar() {
  const navigate = useNavigate();
  const { user, role, hasPermiso, logout } = useAuth();

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <aside className="theme-surface w-64 border-r min-h-screen p-4 flex flex-col">
      <div className="mb-6">
        <h2 className="text-lg font-bold text-slate-800">Admisión FICH</h2>
        <div className="mt-3 flex items-center gap-3">
          {user?.foto_perfil ? (
            <img
              src={STORAGE_BASE_URL + user.foto_perfil}
              alt="Foto de perfil"
              className="w-10 h-10 rounded-full object-cover"
            />
          ) : (
            <div className="w-10 h-10 rounded-full bg-slate-200 flex items-center justify-center text-slate-500">
              <svg viewBox="0 0 24 24" fill="currentColor" className="w-6 h-6" aria-hidden="true">
                <path d="M12 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10Zm0 2c-4.42 0-8 2.24-8 5v1h16v-1c0-2.76-3.58-5-8-5Z" />
              </svg>
            </div>
          )}
          <div>
            <p className="text-xs text-slate-500">
              {user?.nombres} {user?.apellidos}
            </p>
            <p className="text-xs text-blue-600 font-medium">{role?.nombre}</p>
          </div>
        </div>
      </div>

      <nav className="space-y-1 flex-1">
        <NavLink to="/admin" end className={linkClass}>
          Dashboard
        </NavLink>

        {hasPermiso('ver_catalogo') && (
          <NavLink to="/admin/catalogo" className={linkClass}>
            Catálogo Académico
          </NavLink>
        )}

        {hasPermiso('ver_catalogo') && (
          <NavLink to="/admin/conceptos" className={linkClass}>
            Conceptos de Pago
          </NavLink>
        )}

        {hasPermiso('gestionar_pagos') && (
          <NavLink to="/admin/pagos" className={linkClass}>
            Pagos y Recibos
          </NavLink>
        )}

        {hasPermiso('ver_ventanilla') && (
          <NavLink to="/admin/ventanilla" className={linkClass}>
            Ventanilla Rápida
          </NavLink>
        )}

        {hasPermiso('ver_catalogo') && (
          <NavLink to="/admin/postulantes" className={linkClass}>
            Postulantes
          </NavLink>
        )}

        {hasPermiso('ver_reportes') && (
          <NavLink to="/admin/reportes" className={linkClass}>
            Reportes
          </NavLink>
        )}

        {hasPermiso('gestionar_usuarios') && (
          <NavLink to="/admin/usuarios" className={linkClass}>
            Usuarios
          </NavLink>
        )}

        {hasPermiso('gestionar_usuarios') && (
          <NavLink to="/admin/auditoria" className={linkClass}>
            Auditoría
          </NavLink>
        )}

        {hasPermiso('ver_ventanilla') && (
          <NavLink to="/admin/archivo" className={linkClass}>
            Archivo Físico
          </NavLink>
        )}

        {hasPermiso('ver_ventanilla') && (
          <NavLink to="/admin/seguimiento" className={linkClass}>
            Seguimiento y Cierre
          </NavLink>
        )}
      </nav>

      <button
        type="button"
        onClick={handleLogout}
        className="mt-4 w-full rounded-md bg-slate-800 text-white px-3 py-2 text-sm font-medium hover:bg-slate-900 transition"
      >
        Cerrar sesión
      </button>
    </aside>
  );
}
