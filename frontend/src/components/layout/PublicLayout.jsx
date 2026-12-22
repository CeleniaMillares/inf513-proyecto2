import { Outlet } from 'react-router-dom';
import PublicHeader from './PublicHeader';
import Footer from './Footer';
import ToastContainer from '../ui/ToastContainer';

export default function PublicLayout() {
  return (
    <div className="theme-page flex min-h-screen flex-col overflow-x-clip">
      <PublicHeader />
      <main className="flex min-w-0 flex-1 flex-col">
        <Outlet />
      </main>
      <Footer />
      <ToastContainer />
    </div>
  );
}
