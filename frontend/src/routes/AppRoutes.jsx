import { Navigate, Route, Routes } from 'react-router-dom';
import Login from '../pages/auth/Login';
import Dashboard from '../pages/admin/Dashboard';
import Perfil from '../pages/admin/Perfil';
import Auditoria from '../pages/admin/Auditoria';
import Usuarios from '../pages/admin/Usuarios';
import Catalogo from '../pages/admin/Catalogo';
import GestionConceptos from '../pages/admin/GestionConceptos';
import Expedientes from '../pages/admin/Expedientes';
import VentanillaRapida from '../pages/admin/VentanillaRapida';
import RevisionDocumentos from '../pages/admin/RevisionDocumentos';
import OrdenesPago from '../pages/admin/OrdenesPago';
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

export default function AppRoutes() {
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route path="/login" element={<Login />} />
        <Route path="/" element={<Home />} />
        <Route path="/oferta" element={<OfertaAcademica />} />
        <Route path="/preregistro" element={<PreRegistro />} />
        <Route path="/consulta" element={<ConsultaEstado />} />
      </Route>

      <Route element={<ProtectedRoute requiredPermiso="ver_reportes_financieros" />}>
        <Route element={<AdminLayout />}>
          <Route path="/admin" element={<Dashboard />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute requiredPermiso={[
        'ver_catalogo',
        'ver_ventanilla',
        'ver_reportes_operativos',
        'ver_reportes_financieros',
        'ver_reportes_accesos',
        'gestionar_usuarios',
        'ver_auditoria',
      ]} />}>
        <Route element={<AdminLayout />}>
          <Route path="/admin/perfil" element={<Perfil />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute requiredPermiso="gestionar_usuarios" />}>
        <Route element={<AdminLayout />}>
          <Route path="/admin/usuarios" element={<Usuarios />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute requiredPermiso="ver_auditoria" />}>
        <Route element={<AdminLayout />}>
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
          <Route path="/admin/expedientes" element={<Expedientes />} />
          <Route path="/admin/revision-documentos" element={<RevisionDocumentos />} />
          <Route path="/admin/revision-documentos/:id" element={<RevisionDocumentos />} />
          <Route path="/admin/archivo-fisico" element={<ArchivoFisico />} />
          <Route path="/admin/seguimiento" element={<Seguimiento />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute requiredPermiso={['gestionar_pagos', 'registrar_recibos']} />}>
        <Route element={<AdminLayout />}>
          <Route path="/admin/ordenes-pago" element={<OrdenesPago />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute requiredPermiso={[
        'ver_reportes_operativos',
        'ver_reportes_financieros',
        'ver_reportes_accesos',
      ]} />}>
        <Route element={<AdminLayout />}>
          <Route path="/admin/reportes" element={<Reportes />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
