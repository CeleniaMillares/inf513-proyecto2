import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import LogoInstitucional from './LogoInstitucional';
import ThemeSwitcher from './ThemeSwitcher';

const enlaces = [
  { to: '/oferta', etiqueta: 'Oferta Académica' },
  { to: '/preregistro', etiqueta: 'Pre-Registro' },
  { to: '/consulta', etiqueta: 'Consulta Estado' },
];

function IconoMenu({ abierto }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5" aria-hidden="true">
      {abierto ? (
        <path strokeLinecap="round" d="M6 6l12 12M18 6 6 18" />
      ) : (
        <path strokeLinecap="round" d="M4 6h16M4 12h16M4 18h16" />
      )}
    </svg>
  );
}

export default function PublicHeader() {
  const [menuAbierto, setMenuAbierto] = useState(false);
  const [ci, setCi] = useState('');
  const navigate = useNavigate();
  const { user, isAuthenticated, logout, rutaInicialAdmin } = useAuth();
  const autenticado = isAuthenticated();

  const cerrarMenu = () => setMenuAbierto(false);
  const consultar = (evento) => {
    evento.preventDefault();
    const valor = ci.trim();
    if (/^(PRE|EXP)-/i.test(valor)) {
      navigate(`/consulta?codigo=${encodeURIComponent(valor)}`, { state: { codigo: valor } });
    } else {
      navigate('/consulta', { state: { ci: valor } });
    }
    cerrarMenu();
  };

  const accesoInterno = (movil = false) => (
    autenticado ? (
      <div className={`flex items-center gap-2 ${movil ? 'flex-col items-stretch' : ''}`}>
        <span className={`max-w-40 truncate rounded-full bg-white/15 px-3 py-2 text-sm text-white ${movil ? 'text-center' : ''}`}>
          {user?.nombres || user?.ci || 'Usuario'}
        </span>
        <button
          type="button"
          onClick={() => {
            navigate(rutaInicialAdmin());
            cerrarMenu();
          }}
          className="min-h-10 rounded-lg bg-white px-4 py-2 text-sm font-semibold text-slate-900 transition hover:bg-slate-100"
        >
          Ir al Panel
        </button>
        <button
          type="button"
          onClick={async () => {
            await logout();
            navigate('/', { replace: true });
            cerrarMenu();
          }}
          className="min-h-10 rounded-lg border border-white/50 px-4 py-2 text-sm font-medium text-white transition hover:bg-white/10"
        >
          Cerrar Sesión
        </button>
      </div>
    ) : (
      <Link
        to="/login"
        onClick={cerrarMenu}
        className="inline-flex min-h-10 items-center justify-center rounded-lg bg-white px-4 py-2 text-sm font-semibold text-slate-900 transition hover:bg-slate-100"
      >
        Acceso Interno
      </Link>
    )
  );

  return (
    <header className="theme-header border-b border-white/20 px-4 py-3 sm:px-6">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
        <Link
          to="/"
          className="flex min-h-11 shrink-0 items-center gap-2 text-white"
          onClick={cerrarMenu}
          aria-label="FICH UAGRM, inicio"
        >
          <LogoInstitucional className="h-11 w-11" />
          <span className="leading-tight">
            <span className="block text-base font-bold tracking-wide">FICH · UAGRM</span>
            <span className="block text-xs text-white/75">Admisión y Registro</span>
          </span>
        </Link>

        <div className="hidden min-w-0 flex-1 items-center justify-center gap-3 px-3 xl:flex">
          <form onSubmit={consultar} className="flex min-w-0 max-w-xs flex-1 items-center">
            <label htmlFor="consulta-rapida-desktop" className="sr-only">Consulta rápida por C.I.</label>
            <input
              id="consulta-rapida-desktop"
              type="search"
              inputMode="numeric"
              value={ci}
              onChange={(evento) => setCi(evento.target.value)}
              placeholder="Buscar C.I., PRE-... o EXP-..."
              className="min-h-10 min-w-0 flex-1 rounded-l-lg border border-white/50 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-500"
            />
            <button
              type="submit"
              className="min-h-10 rounded-r-lg border border-l-0 border-white/50 bg-white/15 px-3 text-sm font-semibold text-white hover:bg-white/25"
            >
              Ir
            </button>
          </form>

          <nav className="flex shrink-0 items-center gap-1" aria-label="Navegación pública">
            {enlaces.map((enlace) => (
              <Link
                key={enlace.etiqueta}
                to={enlace.to}
                onClick={cerrarMenu}
                className="inline-flex min-h-10 items-center rounded-lg px-3 py-2 text-sm font-medium text-white/90 transition hover:bg-white/15 hover:text-white"
              >
                {enlace.etiqueta}
              </Link>
            ))}
          </nav>
        </div>

        <div className="hidden shrink-0 items-center gap-3 xl:flex">
          <ThemeSwitcher variant="dark" />
          {accesoInterno()}
        </div>

        <button
          type="button"
          onClick={() => setMenuAbierto((actual) => !actual)}
          aria-label={menuAbierto ? 'Cerrar menú' : 'Abrir menú'}
          aria-expanded={menuAbierto}
          className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-white/40 p-2 text-white hover:bg-white/10 xl:hidden"
        >
          <IconoMenu abierto={menuAbierto} />
        </button>
      </div>

      {menuAbierto && (
        <div className="mx-auto mt-3 max-w-7xl space-y-3 border-t border-white/20 pt-3 xl:hidden">
          <form onSubmit={consultar} className="flex items-center">
            <label htmlFor="consulta-rapida-movil" className="sr-only">Consulta rápida por C.I.</label>
            <input
              id="consulta-rapida-movil"
              type="search"
              inputMode="numeric"
              value={ci}
              onChange={(evento) => setCi(evento.target.value)}
              placeholder="Buscar C.I., PRE-... o EXP-..."
              className="min-h-11 min-w-0 flex-1 rounded-l-lg border border-white/50 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-500"
            />
            <button type="submit" className="min-h-11 rounded-r-lg bg-white px-4 text-sm font-semibold text-slate-900">
              Ir
            </button>
          </form>

          <nav className="flex flex-col gap-1" aria-label="Navegación pública móvil">
            {enlaces.map((enlace) => (
              <Link
                key={enlace.etiqueta}
                to={enlace.to}
                onClick={cerrarMenu}
                className="inline-flex min-h-11 items-center rounded-lg px-3 py-2 text-sm font-medium text-white hover:bg-white/10"
              >
                {enlace.etiqueta}
              </Link>
            ))}
          </nav>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/20 pt-3">
            <ThemeSwitcher variant="dark" />
            <div className="w-full">{accesoInterno(true)}</div>
          </div>
        </div>
      )}
    </header>
  );
}
