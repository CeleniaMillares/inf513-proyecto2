import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

const STORAGE_BASE_URL = 'http://127.0.0.1:8001/storage/';
const SidebarContext = createContext(null);

export function useSidebar() {
  const contexto = useContext(SidebarContext);
  if (!contexto) {
    throw new Error('useSidebar debe usarse dentro de AdminLayout');
  }
  return contexto;
}

export function SidebarProvider({ children }) {
  const [abierto, setAbierto] = useState(false);
  const { pathname } = useLocation();

  const abrir = useCallback(() => setAbierto(true), []);
  const cerrar = useCallback(() => setAbierto(false), []);

  useEffect(() => {
    if (window.matchMedia('(min-width: 768px)').matches) return undefined;
    const temporizador = setTimeout(cerrar, 0);
    return () => clearTimeout(temporizador);
  }, [pathname, cerrar]);

  useEffect(() => {
    const media = window.matchMedia('(min-width: 768px)');
    const manejarCambio = (evento) => {
      if (evento.matches) cerrar();
    };
    media.addEventListener('change', manejarCambio);
    return () => media.removeEventListener('change', manejarCambio);
  }, [cerrar]);

  return (
    <SidebarContext.Provider value={{ abierto, abrir, cerrar }}>
      {children}
    </SidebarContext.Provider>
  );
}

function Icono({ nombre, className = 'h-5 w-5' }) {
  const trazos = {
    cap: (
      <>
        <path d="M22 9 12 4 2 9l10 5 10-5Z" />
        <path d="M6 11v5c0 1.7 2.7 3 6 3s6-1.3 6-3v-5" />
        <path d="M22 9v5" />
      </>
    ),
    dashboard: (
      <>
        <rect x="3" y="3" width="7" height="7" rx="1" />
        <rect x="14" y="3" width="7" height="7" rx="1" />
        <rect x="3" y="14" width="7" height="7" rx="1" />
        <rect x="14" y="14" width="7" height="7" rx="1" />
      </>
    ),
    ventanilla: (
      <>
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M19 8v6M22 11h-6" />
      </>
    ),
    expedientes: (
      <path d="M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6Z" />
    ),
    pagos: (
      <>
        <rect x="2" y="6" width="20" height="12" rx="2" />
        <circle cx="12" cy="12" r="2.5" />
        <path d="M6 12h.01M18 12h.01" />
      </>
    ),
    catalogo: (
      <>
        <path d="M12 7v14" />
        <path d="M3 18a2 2 0 0 1 2-2h7V5H5a2 2 0 0 0-2 2v11Z" />
        <path d="M21 18a2 2 0 0 0-2-2h-7V5h7a2 2 0 0 1 2 2v11Z" />
      </>
    ),
    usuarios: (
      <>
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
      </>
    ),
    auditoria: (
      <>
        <rect x="5" y="4" width="14" height="17" rx="2" />
        <path d="M9 4V2h6v2" />
        <path d="m9 14 2 2 4-4" />
      </>
    ),
    perfil: (
      <>
        <circle cx="12" cy="12" r="9" />
        <circle cx="12" cy="8" r="3" />
        <path d="M6.5 19a6 6 0 0 1 11 0" />
      </>
    ),
    reportes: <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />,
    archivo: (
      <>
        <rect x="3" y="4" width="18" height="4" rx="1" />
        <path d="M5 8v11a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8M10 12h4" />
      </>
    ),
    seguimiento: (
      <>
        <circle cx="6" cy="19" r="2" />
        <circle cx="18" cy="5" r="2" />
        <path d="M8 19h5a4 4 0 0 0 0-8h-2a4 4 0 0 1 0-8h5" />
      </>
    ),
    conceptos: (
      <>
        <path d="M5 3v18l2-1.5L9 21l2-1.5L13 21l2-1.5L17 21l2-1.5V3l-2 1.5L15 3l-2 1.5L11 3 9 4.5 7 3 5 4.5Z" />
        <path d="M9 8h6M9 12h6" />
      </>
    ),
    chevron: <path d="m6 9 6 6 6-6" />,
    cerrar: <path d="M6 6l12 12M18 6 6 18" />,
    logout: (
      <>
        <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
        <path d="m16 17 5-5-5-5" />
        <path d="M21 12H9" />
      </>
    ),
  };

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {trazos[nombre]}
    </svg>
  );
}

const enlaceBase = 'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition';

const linkClass = ({ isActive }) =>
  `${enlaceBase} ${
    isActive ? 'theme-primary' : 'text-slate-700 hover:bg-slate-100'
  }`;

const subLinkClass = ({ isActive }) =>
  `flex items-center gap-2 rounded-md py-1.5 pl-11 pr-3 text-xs transition ${
    isActive
      ? 'bg-slate-200 font-semibold text-slate-800'
      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
  }`;

export default function Sidebar() {
  const navigate = useNavigate();
  const { user, role, hasPermiso, logout } = useAuth();
  const { abierto, cerrar } = useSidebar();
  const [perfilAbierto, setPerfilAbierto] = useState(false);
  const [esEscritorio, setEsEscritorio] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(min-width: 768px)').matches
  );
  const botonCerrarRef = useRef(null);

  useEffect(() => {
    const media = window.matchMedia('(min-width: 768px)');
    const manejarCambio = (evento) => setEsEscritorio(evento.matches);
    media.addEventListener('change', manejarCambio);
    return () => media.removeEventListener('change', manejarCambio);
  }, []);

  useEffect(() => {
    if (!abierto) return undefined;

    const manejarTecla = (evento) => {
      if (evento.key === 'Escape') cerrar();
    };
    const desbordamientoOriginal = document.body.style.overflow;

    document.addEventListener('keydown', manejarTecla);
    document.body.style.overflow = 'hidden';
    botonCerrarRef.current?.focus();

    return () => {
      document.removeEventListener('keydown', manejarTecla);
      document.body.style.overflow = desbordamientoOriginal;
    };
  }, [abierto, cerrar]);

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <>
      {abierto && (
        <div
          className="fixed inset-0 z-40 bg-black/50 md:hidden"
          onClick={cerrar}
          aria-hidden="true"
        />
      )}

      <aside
        role={abierto ? 'dialog' : undefined}
        aria-modal={abierto ? true : undefined}
        aria-hidden={!esEscritorio && !abierto ? true : undefined}
        inert={!esEscritorio && !abierto}
        aria-label="Menú principal"
        className={`theme-surface fixed inset-y-0 left-0 z-50 flex w-72 flex-col overflow-y-auto border-r p-4 shadow-xl transition-transform duration-200 ${
          abierto ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
        }`}
      >
        <button
          ref={botonCerrarRef}
          type="button"
          onClick={cerrar}
          aria-label="Cerrar menú"
          className="mb-4 ml-auto rounded-md p-2 text-slate-600 hover:bg-slate-100 md:hidden"
        >
          <Icono nombre="cerrar" />
        </button>

        <div className="mb-6">
          <div className="flex items-center gap-2">
            <Icono nombre="cap" className="h-6 w-6 text-blue-600" />
            <h2 className="text-lg font-bold text-slate-800">Admisión FICH</h2>
          </div>
          <div className="mt-3 flex items-center gap-3">
            {user?.foto_perfil ? (
              <img
                src={STORAGE_BASE_URL + user.foto_perfil}
                alt="Foto de perfil"
                className="h-10 w-10 rounded-full object-cover"
              />
            ) : (
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-200 text-slate-500">
                <svg viewBox="0 0 24 24" fill="currentColor" className="h-6 w-6" aria-hidden="true">
                  <path d="M12 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10Zm0 2c-4.42 0-8 2.24-8 5v1h16v-1c0-2.76-3.58-5-8-5Z" />
                </svg>
              </div>
            )}
            <div className="min-w-0">
              <p className="truncate text-xs text-slate-500">
                {user?.nombres} {user?.apellidos}
              </p>
              <p className="text-xs font-medium text-blue-600">{role?.nombre}</p>
            </div>
          </div>
        </div>

        <nav className="flex-1 space-y-1" onClick={cerrar} aria-label="Navegación principal">
          <NavLink to="/admin" end className={linkClass}>
            <Icono nombre="dashboard" />
            <span>Dashboard</span>
          </NavLink>

          {hasPermiso('ver_ventanilla') && (
            <NavLink to="/admin/ventanilla" className={linkClass}>
              <Icono nombre="ventanilla" />
              <span>Pre-Registro / Ventanilla</span>
            </NavLink>
          )}

          {hasPermiso('ver_ventanilla') && (
            <NavLink to="/admin/postulantes" className={linkClass}>
              <Icono nombre="expedientes" />
              <span>Expedientes / Postulantes</span>
            </NavLink>
          )}

          {hasPermiso('ver_ventanilla') && (
            <NavLink to="/admin/archivo" className={subLinkClass}>
              Archivo Físico
            </NavLink>
          )}

          {hasPermiso('ver_ventanilla') && (
            <NavLink to="/admin/seguimiento" className={subLinkClass}>
              Seguimiento y Cierre
            </NavLink>
          )}

          {hasPermiso(['gestionar_pagos', 'registrar_recibos']) && (
            <NavLink to="/admin/pagos" className={linkClass}>
              <Icono nombre="pagos" />
              <span>Pagos y Recibos</span>
            </NavLink>
          )}

          {hasPermiso('ver_catalogo') && (
            <NavLink to="/admin/conceptos" className={subLinkClass}>
              Conceptos de Pago
            </NavLink>
          )}

          {hasPermiso('ver_catalogo') && (
            <NavLink to="/admin/catalogo" className={linkClass}>
              <Icono nombre="catalogo" />
              <span>Catálogo Académico</span>
            </NavLink>
          )}

          {hasPermiso('gestionar_usuarios') && (
            <NavLink to="/admin/usuarios" className={linkClass}>
              <Icono nombre="usuarios" />
              <span>Usuarios y Roles</span>
            </NavLink>
          )}

          {hasPermiso('gestionar_usuarios') && (
            <NavLink to="/admin/auditoria" className={linkClass}>
              <Icono nombre="auditoria" />
              <span>Auditoría</span>
            </NavLink>
          )}

          {hasPermiso('ver_reportes') && (
            <NavLink to="/admin/reportes" className={subLinkClass}>
              Reportes
            </NavLink>
          )}

          <button
            type="button"
            onClick={() => setPerfilAbierto((actual) => !actual)}
            aria-expanded={perfilAbierto}
            className={`${enlaceBase} w-full text-left text-slate-700 hover:bg-slate-100`}
          >
            <Icono nombre="perfil" />
            <span>Mi Perfil</span>
            <Icono
              nombre="chevron"
              className={`ml-auto h-4 w-4 transition-transform ${perfilAbierto ? 'rotate-180' : ''}`}
            />
          </button>

          {perfilAbierto && (
            <div className="ml-1 rounded-lg border border-slate-200 px-3 py-2 text-xs">
              <p className="font-semibold text-slate-800">Datos de la sesión</p>
              <dl className="mt-2 space-y-1 text-slate-600">
                <div className="flex justify-between gap-2">
                  <dt>C.I.</dt>
                  <dd className="font-medium text-slate-800">{user?.ci || '—'}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt>Correo</dt>
                  <dd className="truncate font-medium text-slate-800">{user?.email || '—'}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt>Rol</dt>
                  <dd className="font-medium text-slate-800">{role?.nombre || '—'}</dd>
                </div>
              </dl>
            </div>
          )}
        </nav>

        <button
          type="button"
          onClick={handleLogout}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-md bg-slate-800 px-3 py-2 text-sm font-medium text-white transition hover:bg-slate-900"
        >
          <Icono nombre="logout" />
          Cerrar sesión
        </button>
      </aside>
    </>
  );
}
