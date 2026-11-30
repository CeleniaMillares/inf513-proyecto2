import { Outlet } from 'react-router-dom';
import BuscadorGlobal from './BuscadorGlobal';
import Footer from './Footer';
import ThemeSwitcher from './ThemeSwitcher';

export default function AdminLayout() {
  return (
    <div className="theme-page min-h-screen flex flex-col">
      <header className="theme-surface border-b px-6 py-3 flex flex-wrap items-center justify-between gap-3">
        <BuscadorGlobal />
        <ThemeSwitcher />
      </header>

      <div className="flex flex-1 min-h-0">
        <Outlet />
      </div>

      <Footer />
    </div>
  );
}
