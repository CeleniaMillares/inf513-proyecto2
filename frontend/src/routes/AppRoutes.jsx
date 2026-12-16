import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import AdminLayout from '../components/layout/AdminLayout';
import PublicLayout from '../components/layout/PublicLayout';
import ProtectedRoute from './ProtectedRoute';

const Login = lazy(() => import('../pages/auth/Login'));
const Dashboard = lazy(() => import('../pages/admin/Dashboard'));
const Perfil = lazy(() => import('../pages/admin/Perfil'));
const Auditoria = lazy(() => import('../pages/admin/Auditoria'));
const Usuarios = lazy(() => import('../pages/admin/Usuarios'));
const Catalogo = lazy(() => import('../pages/admin/Catalogo'));
const Expedientes = lazy(() => import('../pages/admin/Expedientes'));
const VentanillaRapida = lazy(() => import('../pages/admin/VentanillaRapida'));
const RevisionDocumentos = lazy(() => import('../pages/admin/RevisionDocumentos'));
const OrdenesPago = lazy(() => import('../pages/admin/OrdenesPago'));
const ArchivoFisico = lazy(() => import('../pages/admin/ArchivoFisico'));
const Seguimiento = lazy(() => import('../pages/admin/Seguimiento'));
const Reportes = lazy(() => import('../pages/admin/Reportes'));
const Home = lazy(() => import('../pages/public/Home'));
const PreRegistro = lazy(() => import('../pages/public/PreRegistro'));
const ConsultaEstado = lazy(() => import('../pages/public/ConsultaEstado'));
const OfertaAcademica = lazy(() => import('../pages/public/OfertaAcademica'));

function CargandoVista() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center p-6 text-sm text-slate-500">
      Cargando módulo…
    </div>
  );
}

export default function AppRoutes() {
  return (
    <Suspense fallback={<CargandoVista />}>
      <Routes>
        <Route element={<PublicLayout />}>
          <Route path="/login" element={<Login />} />
          <Route path="/" element={<Home />} />
          <Route path="/oferta" element={<OfertaAcademica />} />
          <Route path="/preregistro" element={<PreRegistro />} />
          <Route path="/consulta" element={<ConsultaEstado />} />
        </Route>

        <Route element={<ProtectedRoute requiredPermiso={['ver_dashboard', 'ver_reportes_financieros']} />}>
          <Route element={<AdminLayout />}>
            <Route path="/admin" element={<Dashboard />} />
          </Route>
        </Route>

        <Route element={<ProtectedRoute requiredPermiso={[
          'ver_dashboard',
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
          </Route>
        </Route>

        <Route element={<ProtectedRoute requiredPermiso="ver_ventanilla" />}>
          <Route element={<AdminLayout />}>
            <Route path="/admin/ventanilla" element={<VentanillaRapida />} />
            <Route path="/admin/expedientes" element={<Expedientes />} />
            <Route path="/admin/revision" element={<RevisionDocumentos />} />
            <Route path="/admin/revision/:id" element={<RevisionDocumentos />} />
            <Route path="/admin/revision-documentos" element={<RevisionDocumentos />} />
            <Route path="/admin/revision-documentos/:id" element={<RevisionDocumentos />} />
            <Route path="/admin/archivo" element={<ArchivoFisico />} />
            <Route path="/admin/archivo-fisico" element={<ArchivoFisico />} />
            <Route path="/admin/seguimiento" element={<Seguimiento />} />
          </Route>
        </Route>

        <Route element={<ProtectedRoute requiredPermiso={['gestionar_pagos', 'registrar_recibos']} />}>
          <Route element={<AdminLayout />}>
            <Route path="/admin/pagos" element={<OrdenesPago />} />
            <Route path="/admin/ordenes-pago" element={<OrdenesPago />} />
          </Route>
        </Route>

        <Route path="/admin/conceptos" element={<Navigate to="/admin/pagos" replace />} />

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
    </Suspense>
  );
}
