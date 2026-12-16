import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import api from '../services/api';

const AuthContext = createContext(null);
let promesaMeEnVuelo = null;
let tokenEnVuelo = null;

function consultarMeDeduplicado(tokenActual) {
  if (promesaMeEnVuelo && tokenEnVuelo === tokenActual) {
    return promesaMeEnVuelo;
  }

  tokenEnVuelo = tokenActual;
  promesaMeEnVuelo = api.get('/me').finally(() => {
    promesaMeEnVuelo = null;
    tokenEnVuelo = null;
  });

  return promesaMeEnVuelo;
}

function normalizarPermisos(lista) {
  if (!Array.isArray(lista)) return [];
  return lista
    .map((permiso) => (typeof permiso === 'string' ? permiso : permiso?.nombre))
    .filter(Boolean);
}

function normalizarRoles(lista, rolPrincipal) {
  const base = Array.isArray(lista) ? [...lista] : [];
  if (rolPrincipal) {
    base.unshift(rolPrincipal);
  }
  const vistos = new Set();
  const resultado = [];
  for (const item of base) {
    if (!item) continue;
    const clave = typeof item === 'string' ? item.toLowerCase() : (item.id_rol ?? item.nombre?.toLowerCase());
    if (!clave || vistos.has(clave)) continue;
    vistos.add(clave);
    resultado.push(item);
  }
  return resultado;
}

export function resolverRutaInicial(permisosDisponibles = []) {
  const disponibles = permisosDisponibles.map((p) => String(p).toLowerCase());
  const tiene = (req) => {
    const lista = Array.isArray(req) ? req : [req];
    return lista.some((p) => disponibles.includes(String(p).toLowerCase()));
  };

  if (tiene(['ver_dashboard', 'ver_reportes_financieros'])) return '/admin';
  if (tiene('gestionar_usuarios')) return '/admin/usuarios';
  if (tiene('ver_auditoria')) return '/admin/auditoria';
  if (tiene('ver_ventanilla')) return '/admin/ventanilla';
  if (tiene(['ver_reportes_operativos', 'ver_reportes_accesos'])) return '/admin/reportes';
  return '/admin/perfil';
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
  const [roles, setRoles] = useState(() => {
    const raw = localStorage.getItem('roles');
    return raw ? JSON.parse(raw) : [];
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

    api.defaults.headers.common.Authorization = `Bearer ${tokenGuardado}`;

    const restaurarSesion = async () => {
      try {
        const { data } = await consultarMeDeduplicado(tokenGuardado);
        const usuarioRestaurado = data.usuario;
        const rolRestaurado = usuarioRestaurado?.rol ?? data.rol ?? null;
        const rolesRestaurados = normalizarRoles(data.roles ?? usuarioRestaurado?.roles, rolRestaurado);
        const permisosRestaurados = normalizarPermisos(data.permisos ?? usuarioRestaurado?.permisos);

        if (!activo) return;

        setUser(usuarioRestaurado);
        setRole(rolRestaurado);
        setRoles(rolesRestaurados);
        setPermisos(permisosRestaurados);
        localStorage.setItem('user', JSON.stringify(usuarioRestaurado));
        localStorage.setItem('role', JSON.stringify(rolRestaurado));
        localStorage.setItem('roles', JSON.stringify(rolesRestaurados));
        localStorage.setItem('permisos', JSON.stringify(permisosRestaurados));
        api.defaults.headers.common.Authorization = `Bearer ${tokenGuardado}`;
      } catch (error) {
        const estado = error?.response?.status;
        if (import.meta.env.DEV) {
          console.error('[AuthContext] No se pudo restaurar la sesión', estado ?? error?.message);
        }
        if (!activo) return;

        if (estado === 401 || estado === 403) {
          localStorage.removeItem('token');
          localStorage.removeItem('user');
          localStorage.removeItem('role');
          localStorage.removeItem('roles');
          localStorage.removeItem('permisos');
          delete api.defaults.headers.common.Authorization;
          setToken(null);
          setUser(null);
          setRole(null);
          setRoles([]);
          setPermisos([]);
        }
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
    const response = await api.post('/login', { ci, password });
    const { token: newToken, usuario, rol, roles: rolesLogin, permisos: permisosLogin } = response.data;

    if (!newToken) {
      throw new Error('El servidor no devolvió un token válido.');
    }

    const rolesNormalizados = normalizarRoles(rolesLogin ?? usuario?.roles, rol ?? usuario?.rol);
    const permisosNormalizados = normalizarPermisos(permisosLogin ?? usuario?.permisos);

    localStorage.setItem('token', newToken);
    localStorage.setItem('user', JSON.stringify(usuario));
    localStorage.setItem('role', JSON.stringify(rol));
    localStorage.setItem('roles', JSON.stringify(rolesNormalizados));
    localStorage.setItem('permisos', JSON.stringify(permisosNormalizados));
    api.defaults.headers.common.Authorization = `Bearer ${newToken}`;

    setToken(newToken);
    setUser(usuario);
    setRole(rol);
    setRoles(rolesNormalizados);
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
      localStorage.removeItem('roles');
      localStorage.removeItem('permisos');
      delete api.defaults.headers.common.Authorization;
      setToken(null);
      setUser(null);
      setRole(null);
      setRoles([]);
      setPermisos([]);
      setAuthLoading(false);
    }
  }, []);

  const isAuthenticated = useCallback(() => Boolean(token), [token]);

  const actualizarUsuario = useCallback((cambios) => {
    setUser((actual) => {
      const siguiente = actual ? { ...actual, ...cambios } : cambios;
      if (siguiente) {
        localStorage.setItem('user', JSON.stringify(siguiente));
      }
      return siguiente;
    });
  }, []);

  const actualizarUsuarioSesion = useCallback((datosActualizados) => {
    const usuarioActualizado = datosActualizados?.user
      ?? datosActualizados?.usuario
      ?? datosActualizados;
    const rolActualizado = datosActualizados?.rol ?? usuarioActualizado?.rol ?? null;
    const rolesActualizados = normalizarRoles(
      datosActualizados?.roles ?? usuarioActualizado?.roles,
      rolActualizado
    );
    const permisosActualizados = normalizarPermisos(
      datosActualizados?.permisos ?? usuarioActualizado?.permisos
    );
    const usuarioConAcceso = {
      ...usuarioActualizado,
      rol: rolActualizado,
      roles: rolesActualizados,
      permisos: permisosActualizados,
    };

    setUser((actual) => {
      const siguiente = actual ? { ...actual, ...usuarioConAcceso } : usuarioConAcceso;
      localStorage.setItem('user', JSON.stringify(siguiente));
      return siguiente;
    });
    setRole(rolActualizado);
    setRoles(rolesActualizados);
    setPermisos(permisosActualizados);
    localStorage.setItem('role', JSON.stringify(rolActualizado));
    localStorage.setItem('roles', JSON.stringify(rolesActualizados));
    localStorage.setItem('permisos', JSON.stringify(permisosActualizados));
  }, []);

  const hasRole = useCallback((requiredRole) => {
    if (!requiredRole) return true;
    const nombresAsignados = normalizarRoles(roles, role)
      .map((item) => String(typeof item === 'string' ? item : item?.nombre ?? '').toLowerCase())
      .filter(Boolean);
    if (!nombresAsignados.length) return false;
    const requeridos = (Array.isArray(requiredRole) ? requiredRole : [requiredRole])
      .map((r) => String(r).toLowerCase());
    return requeridos.some((r) => nombresAsignados.includes(r));
  }, [role, roles]);

  const hasPermiso = useCallback((requiredPermiso) => {
    if (!requiredPermiso) return true;
    const requeridos = (Array.isArray(requiredPermiso) ? requiredPermiso : [requiredPermiso])
      .map((permiso) => String(permiso).toLowerCase());
    const disponibles = permisos.map((permiso) => String(permiso).toLowerCase());
    return requeridos.some((permiso) => disponibles.includes(permiso));
  }, [permisos]);

  const rutaInicialAdmin = useCallback(() => resolverRutaInicial(permisos), [permisos]);

  const value = useMemo(
    () => ({
      user,
      token,
      role,
      roles,
      permisos,
      authLoading,
      login,
      logout,
      isAuthenticated,
      actualizarUsuario,
      actualizarUsuarioSesion,
      hasRole,
      hasPermiso,
      rutaInicialAdmin,
    }),
    [user, token, role, roles, permisos, authLoading, login, logout, isAuthenticated, actualizarUsuario, actualizarUsuarioSesion, hasRole, hasPermiso, rutaInicialAdmin]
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
