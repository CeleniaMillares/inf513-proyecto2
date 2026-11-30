import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Login from '../pages/auth/Login';
import Dashboard from '../pages/admin/Dashboard';
import Auditoria from '../pages/admin/Auditoria';
import Usuarios from '../pages/admin/Usuarios';
import Catalogo from '../pages/admin/Catalogo';
import GestionConceptos from '../pages/admin/GestionConceptos';
import GestionPostulantes from '../pages/admin/GestionPostulantes';
import VentanillaRapida from '../pages/admin/VentanillaRapida';
import CotejoDocumentos from '../pages/admin/CotejoDocumentos';
import GestionPagos from '../pages/admin/GestionPagos';
import ArchivoFisico from '../pages/admin/ArchivoFisico';
import Seguimiento from '../pages/admin/Seguimiento';
import Reportes from '../pages/admin/Reportes';
import Home from '../pages/public/Home';
import PreRegistro from '../pages/public/PreRegistro';
import ConsultaEstado from '../pages/public/ConsultaEstado';
import OfertaAcademica from '../pages/public/OfertaAcademica';
import AdminLayout from '../components/layout/AdminLayout';
import PublicLayout from '../components/layout/PublicLayout';
import ProtectedRoute from './ProtectedRoute';

function HomeRoute() {
  const { authLoading, isAuthenticated } = useAuth();
  if (authLoading) {
    return <p className="p-8 text-center text-slate-500">Cargando sesión…</p>;
  }
  if (isAuthenticated()) {
    return <Navigate to="/admin" replace />;
  }
  return <Home />;
}

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<PublicLayout />}>
        <Route path="/" element={<HomeRoute />} />
        <Route path="/oferta" element={<OfertaAcademica />} />
        <Route path="/preregistro" element={<PreRegistro />} />
        <Route path="/consulta" element={<ConsultaEstado />} />
      </Route>

      <Route element={<ProtectedRoute />}>
        <Route element={<AdminLayout />}>
          <Route path="/admin" element={<Dashboard />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute requiredPermiso="gestionar_usuarios" />}>
        <Route element={<AdminLayout />}>
          <Route path="/admin/usuarios" element={<Usuarios />} />
          <Route path="/admin/auditoria" element={<Auditoria />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute requiredPermiso="ver_catalogo" />}>
        <Route element={<AdminLayout />}>
          <Route path="/admin/catalogo" element={<Catalogo />} />
          <Route path="/admin/conceptos" element={<GestionConceptos />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute requiredPermiso="ver_ventanilla" />}>
        <Route element={<AdminLayout />}>
          <Route path="/admin/ventanilla" element={<VentanillaRapida />} />
          <Route path="/admin/postulantes" element={<GestionPostulantes />} />
          <Route path="/admin/cotejo/:id" element={<CotejoDocumentos />} />
          <Route path="/admin/archivo" element={<ArchivoFisico />} />
          <Route path="/admin/seguimiento" element={<Seguimiento />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute requiredPermiso={['gestionar_pagos', 'registrar_recibos']} />}>
        <Route element={<AdminLayout />}>
          <Route path="/admin/pagos" element={<GestionPagos />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute requiredPermiso="ver_reportes" />}>
        <Route element={<AdminLayout />}>
          <Route path="/admin/reportes" element={<Reportes />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
