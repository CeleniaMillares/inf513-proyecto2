import { Link, Outlet } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import BuscadorGlobal from './BuscadorGlobal';
import Footer from './Footer';
import ThemeSwitcher from './ThemeSwitcher';
import { SidebarProvider, useSidebar } from './Sidebar';
import LogoInstitucional from './LogoInstitucional';
import ToastContainer from '../ui/ToastContainer';

function EncabezadoAdmin() {
  const { abierto, abrir } = useSidebar();
  const { hasPermiso } = useAuth();
  const puedeBuscar = hasPermiso('ver_ventanilla');

  return (
    <header className="theme-surface flex flex-wrap items-center justify-between gap-2.5 border-b px-3 py-3 sm:px-4 md:px-6">
      <div className="flex min-w-0 items-center gap-2 lg:hidden">
        <button
          type="button"
          onClick={abrir}
          aria-label="Abrir menú"
          aria-expanded={abierto}
          className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-md border-2 border-slate-400 p-2 text-slate-800 hover:bg-slate-100 dark:border-slate-500 dark:text-slate-100 dark:hover:bg-slate-800"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5" aria-hidden="true">
            <path strokeLinecap="round" d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>
        <Link
          to="/"
          className="-m-1 flex min-w-0 items-center gap-2 rounded-lg p-1 transition hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <LogoInstitucional className="h-9 w-9 shrink-0" />
          <div className="min-w-0 leading-tight">
            <p className="truncate text-sm font-bold text-slate-900 dark:text-white">FICH · UAGRM</p>
            <p className="truncate text-xs text-slate-600 dark:text-slate-300">Admisión y Registro</p>
          </div>
        </Link>
      </div>

      {puedeBuscar ? (
        <div className="order-3 w-full lg:order-none lg:max-w-md lg:flex-1">
          <BuscadorGlobal />
        </div>
      ) : (
        <div className="hidden lg:block" />
      )}

      <div className="flex w-full justify-end sm:w-auto lg:ml-auto">
        <ThemeSwitcher />
      </div>
    </header>
  );
}

export default function AdminLayout() {
  return (
    <SidebarProvider>
      <div className="theme-page flex min-h-screen flex-col overflow-x-clip lg:pl-72">
        <EncabezadoAdmin />

        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <Outlet />
        </div>

        <Footer />
      </div>
      <ToastContainer />
    </SidebarProvider>
  );
}
