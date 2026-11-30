import { Link, NavLink } from 'react-router-dom';

const linkClass = ({ isActive }) =>
  `rounded-md px-3 py-2 text-sm font-medium transition ${
    isActive ? 'bg-white/20 text-white' : 'text-white/80 hover:bg-white/10 hover:text-white'
  }`;

export default function PublicHeader() {
  return (
    <header className="theme-header border-b border-white/20 px-6 py-3 flex flex-wrap items-center justify-between gap-3">
      <Link to="/" className="flex items-center gap-2 text-white">
        <span className="rounded-md bg-red-600 px-2 py-1 text-sm font-bold tracking-wide">FICH</span>
        <span className="text-lg font-semibold">Admisión</span>
      </Link>
      <nav className="flex flex-wrap items-center gap-1" aria-label="Navegación pública">
        <NavLink to="/oferta" className={linkClass}>
          Oferta Académica
        </NavLink>
        <NavLink to="/preregistro" className={linkClass}>
          Pre-Registro
        </NavLink>
        <NavLink to="/consulta" className={linkClass}>
          Consultar Estado
        </NavLink>
        <Link
          to="/login"
          className="rounded-md bg-white px-3 py-2 text-sm font-semibold text-blue-800 transition hover:bg-blue-50"
        >
          Login
        </Link>
      </nav>
    </header>
  );
}
