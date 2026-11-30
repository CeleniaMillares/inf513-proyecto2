import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';

const linkClass = ({ isActive }) =>
  `inline-flex min-h-11 items-center rounded-md px-3 py-2 text-sm font-medium transition ${
    isActive ? 'bg-white/20 text-white' : 'text-white/80 hover:bg-white/10 hover:text-white'
  }`;

const enlaces = [
  { to: '/oferta', etiqueta: 'Oferta Académica' },
  { to: '/preregistro', etiqueta: 'Pre-Registro' },
  { to: '/consulta', etiqueta: 'Consultar Estado' },
];

export default function PublicHeader() {
  const [menuAbierto, setMenuAbierto] = useState(false);
  const cerrarMenu = () => setMenuAbierto(false);

  return (
    <header className="theme-header border-b border-white/20 px-4 py-3 md:px-6">
      <div className="flex items-center justify-between gap-3">
        <Link to="/" className="flex min-h-11 min-w-0 items-center gap-2 text-white" onClick={cerrarMenu}>
          <span className="shrink-0 rounded-md bg-red-600 px-2 py-1 text-sm font-bold tracking-wide">FICH</span>
          <span className="truncate text-lg font-semibold">Admisión</span>
        </Link>

        <nav className="hidden items-center gap-1 md:flex" aria-label="Navegación pública">
          {enlaces.map((enlace) => (
            <NavLink key={enlace.to} to={enlace.to} className={linkClass}>
              {enlace.etiqueta}
            </NavLink>
          ))}
          <Link to="/login" className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-md bg-white px-3 py-2 text-sm font-semibold text-blue-800 transition hover:bg-blue-50">
            Login
          </Link>
        </nav>

        <button
          type="button"
          onClick={() => setMenuAbierto((actual) => !actual)}
          aria-label={menuAbierto ? 'Cerrar menú' : 'Abrir menú'}
          aria-expanded={menuAbierto}
          className="min-h-11 min-w-11 shrink-0 rounded-md border border-white/40 p-2 text-white hover:bg-white/10 md:hidden"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-5 h-5" aria-hidden="true">
            {menuAbierto ? (
              <path strokeLinecap="round" d="M6 6l12 12M18 6L6 18" />
            ) : (
              <path strokeLinecap="round" d="M4 6h16M4 12h16M4 18h16" />
            )}
          </svg>
        </button>
      </div>

      {menuAbierto && (
        <nav className="mt-3 flex flex-col gap-1 border-t border-white/20 pt-3 md:hidden" aria-label="Navegación pública móvil">
          {enlaces.map((enlace) => (
            <NavLink key={enlace.to} to={enlace.to} className={linkClass} onClick={cerrarMenu}>
              {enlace.etiqueta}
            </NavLink>
          ))}
          <Link to="/login" className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-md bg-white px-3 py-2 text-sm font-semibold text-blue-800 transition hover:bg-blue-50" onClick={cerrarMenu}>
            Login
          </Link>
        </nav>
      )}
    </header>
  );
}
