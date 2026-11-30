import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import api from '../services/api';

const AuthContext = createContext(null);

function normalizarPermisos(lista) {
  if (!Array.isArray(lista)) return [];
  return lista
    .map((permiso) => (typeof permiso === 'string' ? permiso : permiso?.nombre))
    .filter(Boolean);
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem('token'));
  const [user, setUser] = useState(() => {
    const raw = localStorage.getItem('user');
    return raw ? JSON.parse(raw) : null;
  });
  const [role, setRole] = useState(() => {
    const raw = localStorage.getItem('role');
    return raw ? JSON.parse(raw) : null;
  });
  const [permisos, setPermisos] = useState(() => {
    const raw = localStorage.getItem('permisos');
    return raw ? normalizarPermisos(JSON.parse(raw)) : [];
  });
  const [authLoading, setAuthLoading] = useState(() => Boolean(localStorage.getItem('token')));

  useEffect(() => {
    let activo = true;
    const tokenGuardado = localStorage.getItem('token');

    if (!tokenGuardado) {
      return undefined;
    }

    const restaurarSesion = async () => {
      try {
        const { data } = await api.get('/me');
        const usuarioRestaurado = data.usuario;
        const rolRestaurado = usuarioRestaurado?.rol ?? data.rol ?? null;
        const permisosRestaurados = normalizarPermisos(data.permisos ?? usuarioRestaurado?.permisos);

        if (!activo) return;

        setUser(usuarioRestaurado);
        setRole(rolRestaurado);
        setPermisos(permisosRestaurados);
        localStorage.setItem('user', JSON.stringify(usuarioRestaurado));
        localStorage.setItem('role', JSON.stringify(rolRestaurado));
        localStorage.setItem('permisos', JSON.stringify(permisosRestaurados));
        api.defaults.headers.common.Authorization = `Bearer ${tokenGuardado}`;
      } catch (error) {
        console.error('[AuthContext] No se pudo restaurar la sesión', error?.response?.status);
        if (!activo) return;

        localStorage.removeItem('token');
        localStorage.removeItem('user');
        localStorage.removeItem('role');
        localStorage.removeItem('permisos');
        delete api.defaults.headers.common.Authorization;
        setToken(null);
        setUser(null);
        setRole(null);
        setPermisos([]);
      } finally {
        if (activo) setAuthLoading(false);
      }
    };

    restaurarSesion();

    return () => {
      activo = false;
    };
  }, []);

  const login = useCallback(async (ci, password) => {
    await api.get('/sanctum/csrf-cookie', { baseURL: 'http://localhost:8001' });
    const response = await api.post('/login', { ci, password });
    const { token: newToken, usuario, rol, permisos: permisosLogin } = response.data;

    if (!newToken) {
      throw new Error('El servidor no devolvió un token válido.');
    }

    const permisosNormalizados = normalizarPermisos(permisosLogin ?? usuario?.permisos);

    localStorage.setItem('token', newToken);
    localStorage.setItem('user', JSON.stringify(usuario));
    localStorage.setItem('role', JSON.stringify(rol));
    localStorage.setItem('permisos', JSON.stringify(permisosNormalizados));
    api.defaults.headers.common.Authorization = `Bearer ${newToken}`;

    setToken(newToken);
    setUser(usuario);
    setRole(rol);
    setPermisos(permisosNormalizados);
    setAuthLoading(false);

    return response.data;
  }, []);

  const logout = useCallback(async () => {
    try {
      if (localStorage.getItem('token')) {
        await api.post('/logout');
      }
    } catch {
      // Ignorar errores de cierre de sesión remoto; se limpia estado local.
    } finally {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      localStorage.removeItem('role');
      localStorage.removeItem('permisos');
      delete api.defaults.headers.common.Authorization;
      setToken(null);
      setUser(null);
      setRole(null);
      setPermisos([]);
      setAuthLoading(false);
    }
  }, []);

  const isAuthenticated = useCallback(() => Boolean(token), [token]);

  const hasRole = useCallback((requiredRole) => {
    if (!requiredRole) return true;
    const current = role?.nombre || role;
    if (!current) return false;
    if (Array.isArray(requiredRole)) {
      return requiredRole.map((r) => r.toLowerCase()).includes(String(current).toLowerCase());
    }
    return String(current).toLowerCase() === String(requiredRole).toLowerCase();
  }, [role]);

  const hasPermiso = useCallback((requiredPermiso) => {
    if (!requiredPermiso) return true;
    const requeridos = (Array.isArray(requiredPermiso) ? requiredPermiso : [requiredPermiso])
      .map((permiso) => String(permiso).toLowerCase());
    const disponibles = permisos.map((permiso) => String(permiso).toLowerCase());
    return requeridos.some((permiso) => disponibles.includes(permiso));
  }, [permisos]);

  const value = useMemo(
    () => ({
      user,
      token,
      role,
      permisos,
      authLoading,
      login,
      logout,
      isAuthenticated,
      hasRole,
      hasPermiso,
    }),
    [user, token, role, permisos, authLoading, login, logout, isAuthenticated, hasRole, hasPermiso]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth debe usarse dentro de un AuthProvider.');
  }
  return context;
}
