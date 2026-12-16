import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { resolverRutaInicial, useAuth } from '../../context/AuthContext';
import { BACKEND_BASE_URL } from '../../services/api';
import LogoInstitucional from '../../components/layout/LogoInstitucional';

const CREDENCIALES_DEMO = [
  { ci: '10000001', cargo: 'Decano', clave: 'admin123' },
  { ci: '11223344', cargo: 'Vicedecano', clave: 'admin123' },
  { ci: '12345678', cargo: 'Encargado', clave: 'admin123' },
  { ci: '87654321', cargo: 'Apoyo Técnico', clave: 'admin123' },
];

export default function Login() {
  const navigate = useNavigate();
  const { login, isAuthenticated, rutaInicialAdmin } = useAuth();
  const [ci, setCi] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);

  if (isAuthenticated()) {
    return <Navigate to={rutaInicialAdmin()} replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!ci.trim() || !password.trim()) {
      setError('Todos los campos son obligatorios.');
      return;
    }

    try {
      setCargando(true);
      const data = await login(ci.trim(), password);
      const permisosRecibidos = (data?.permisos ?? []).map((p) =>
        typeof p === 'string' ? p : p?.nombre
      );
      navigate(resolverRutaInicial(permisosRecibidos), { replace: true });
    } catch (err) {
      if (import.meta.env.DEV) {
        console.error('[Login] Error en login', err?.response?.status);
      }
      const mensaje =
        err.response?.data?.mensaje ||
        err.response?.data?.message ||
        (err.message === 'Network Error'
          ? `No se pudo conectar con el servidor. Verifique que el backend esté en ${BACKEND_BASE_URL} y CORS.`
          : 'No se pudo iniciar sesión. Verifique sus credenciales.');
      setError(mensaje);
    } finally {
      setCargando(false);
    }
  };

  const seleccionarCredencial = (cuenta) => {
    setError('');
    setCi(cuenta.ci);
    setPassword(cuenta.clave);
  };

  return (
    <div className="theme-page flex flex-1 items-center justify-center px-4 py-8">
      <div className="theme-surface w-full max-w-md rounded-xl border p-5 shadow-lg sm:p-6 md:p-8">
        <Link
          to="/"
          className="mb-4 flex flex-col items-center rounded-lg p-1 text-center transition hover:opacity-85"
        >
          <LogoInstitucional className="h-16 w-16" />
          <h1 className="mt-3 text-xl font-bold text-slate-800 sm:text-2xl">FICH · UAGRM</h1>
          <p className="text-sm text-slate-500">Admisión y Registro</p>
        </Link>
        <p className="text-sm text-slate-500 text-center mt-2 mb-6">Inicie sesión con su CI y contraseña</p>

        {error && (
          <div className="mb-4 rounded-md bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="ci" className="block text-sm font-medium text-slate-700 mb-1">
              CI
            </label>
            <input
              id="ci"
              type="text"
              value={ci}
              onChange={(e) => setCi(e.target.value)}
              className="w-full min-h-11 rounded-md border border-slate-300 px-3 py-2.5 text-base focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Ingrese su CI"
              autoComplete="username"
            />
          </div>

          <div>
            <label htmlFor="password" className="block text-sm font-medium text-slate-700 mb-1">
              Contraseña
            </label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full min-h-11 rounded-md border border-slate-300 px-3 py-2.5 text-base focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Ingrese su contraseña"
              autoComplete="current-password"
            />
          </div>

          <button
            type="submit"
            disabled={cargando}
            className="block w-full min-h-11 rounded-md bg-blue-600 py-2.5 font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60 md:mx-auto md:w-auto md:px-8"
          >
            {cargando ? 'Ingresando...' : 'Ingresar'}
          </button>
        </form>

        <div className="mt-6 border-t border-slate-200 pt-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Acceso rápido de demostración (clave: <span className="font-mono">admin123</span>)
          </p>
          <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            {CREDENCIALES_DEMO.map((cuenta) => (
              <button
                key={cuenta.ci}
                type="button"
                onClick={() => seleccionarCredencial(cuenta)}
                className="flex flex-col rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-left text-xs transition hover:border-blue-300 hover:bg-blue-50"
              >
                <span className="font-semibold text-slate-800">{cuenta.cargo}</span>
                <span className="font-mono text-[11px] text-slate-600">CI: {cuenta.ci}</span>
              </button>
            ))}
          </div>
          <p className="mt-3 text-xs text-slate-600">
            El rol Postulante utiliza el portal público y no requiere una cuenta interna.{' '}
            <Link to="/preregistro" className="font-semibold text-blue-700 underline">
              Iniciar pre-registro
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
