import { Outlet } from 'react-router-dom';
import BuscadorGlobal from './BuscadorGlobal';
import Footer from './Footer';
import ThemeSwitcher from './ThemeSwitcher';
import { SidebarProvider, useSidebar } from './Sidebar';

function EncabezadoAdmin() {
  const { abierto, abrir } = useSidebar();

  return (
    <header className="theme-surface border-b px-4 py-3 flex flex-wrap items-center justify-between gap-3 md:px-6">
      <button
        type="button"
        onClick={abrir}
        aria-label="Abrir menú"
        aria-expanded={abierto}
        className="rounded-md border border-slate-300 p-2 text-slate-700 hover:bg-slate-100 md:hidden"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-5 h-5" aria-hidden="true">
          <path strokeLinecap="round" d="M4 6h16M4 12h16M4 18h16" />
        </svg>
      </button>
      <BuscadorGlobal />
      <ThemeSwitcher />
    </header>
  );
}

export default function AdminLayout() {
  return (
    <SidebarProvider>
      <div className="theme-page flex min-h-screen flex-col md:pl-72">
        <EncabezadoAdmin />

        <div className="flex flex-1 min-h-0">
          <Outlet />
        </div>

        <Footer />
      </div>
    </SidebarProvider>
  );
}
