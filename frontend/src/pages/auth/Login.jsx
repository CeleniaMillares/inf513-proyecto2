import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export default function Login() {
  const navigate = useNavigate();
  const { login, isAuthenticated } = useAuth();
  const [ci, setCi] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);

  if (isAuthenticated()) {
    return <Navigate to="/admin" replace />;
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
      await login(ci.trim(), password);
      navigate('/admin', { replace: true });
    } catch (err) {
      console.error('[Login] Error en login', err?.response?.status);
      const mensaje =
        err.response?.data?.mensaje ||
        err.response?.data?.message ||
        (err.message === 'Network Error'
          ? 'No se pudo conectar con el servidor. Verifique que el backend esté en http://127.0.0.1:8001 y CORS.'
          : 'No se pudo iniciar sesión. Verifique sus credenciales.');
      setError(mensaje);
    } finally {
      setCargando(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 flex items-center justify-center px-4">
      <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-lg sm:p-6 md:p-8">

        <h1 className="text-center text-xl font-bold text-slate-800 sm:text-2xl">Sistema de Admisión</h1>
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
      </div>
    </div>
  );
}
