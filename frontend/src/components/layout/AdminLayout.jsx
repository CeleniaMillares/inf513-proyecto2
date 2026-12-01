import { Link, Outlet } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import BuscadorGlobal from './BuscadorGlobal';
import Footer from './Footer';
import ThemeSwitcher from './ThemeSwitcher';
import { SidebarProvider, useSidebar } from './Sidebar';
import LogoInstitucional from './LogoInstitucional';

function EncabezadoAdmin() {
  const { abierto, abrir } = useSidebar();
  const { hasPermiso } = useAuth();

  return (
    <header className="theme-surface border-b px-4 py-3 flex flex-wrap items-center justify-between gap-3 md:px-6">
      <div className="flex items-center gap-2 lg:hidden">
        <button
          type="button"
          onClick={abrir}
          aria-label="Abrir menú"
          aria-expanded={abierto}
          className="min-h-11 min-w-11 rounded-md border-2 border-slate-400 p-2 text-slate-800 hover:bg-slate-100 dark:border-slate-500 dark:text-slate-100 dark:hover:bg-slate-800"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-5 h-5" aria-hidden="true">
            <path strokeLinecap="round" d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>
        <Link
          to="/"
          aria-label="FICH UAGRM, ir a inicio"
          className="flex items-center gap-2 rounded-lg p-1 -m-1 transition hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <LogoInstitucional className="h-9 w-9" />
          <div className="leading-tight">
            <p className="text-sm font-bold text-slate-900 dark:text-white">FICH · UAGRM</p>
            <p className="text-xs text-slate-600 dark:text-slate-300">Admisión y Registro</p>
          </div>
        </Link>
      </div>
      {hasPermiso('ver_ventanilla') ? <BuscadorGlobal /> : <div className="hidden lg:block" />}
      <ThemeSwitcher />
    </header>
  );
}

export default function AdminLayout() {
  return (
    <SidebarProvider>
      <div className="theme-page flex min-h-screen flex-col lg:pl-72">
        <EncabezadoAdmin />

        <div className="flex flex-1 min-h-0">
          <Outlet />
        </div>

        <Footer />
      </div>
    </SidebarProvider>
  );
}
