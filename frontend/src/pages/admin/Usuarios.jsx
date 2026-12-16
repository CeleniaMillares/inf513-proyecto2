import { useCallback, useEffect, useState } from 'react';
import Sidebar from '../../components/layout/Sidebar';
import BotonVolver from '../../components/layout/BotonVolver';
import { useAuth } from '../../context/AuthContext';
import { STORAGE_BASE_URL } from '../../services/api';
import {
  actualizarUsuario,
  crearUsuario,
  desactivarUsuario,
  getRoles,
  getUsuarios,
} from '../../services/usuarioService';

const formularioVacio = {
  nombres: '',
  apellidos: '',
  telefono: '',
  ci: '',
  email: '',
  password: '',
  id_rol: '',
  foto_perfil: '',
  fotoArchivo: null,
  activo: true,
};

function mensajeBackend(error, porDefecto) {
  const data = error?.response?.data;
  if (data?.mensaje) return data.mensaje;
  if (data?.errors && typeof data.errors === 'object') {
    return Object.values(data.errors).flat().join(' ');
  }
  if (data?.message) return data.message;
  return porDefecto;
}

function detalleError(error, porDefecto) {
  const estado = error?.response?.status ?? 'SIN_RESPUESTA';
  const mensaje = mensajeBackend(error, porDefecto);
  const crudo = error?.response?.data
    ? JSON.stringify(error.response.data)
    : error?.message ?? '';
  return `[${estado}] ${mensaje}${crudo && crudo !== mensaje ? ` → ${crudo}` : ''}`;
}

function nombresRoles(usuario) {
  const principal = usuario.rol?.nombre;
  return principal ? [principal] : ['—'];
}

function extraerLista(responseData, claves = []) {
  if (Array.isArray(responseData)) return responseData;

  for (const clave of claves) {
    if (Array.isArray(responseData?.[clave])) return responseData[clave];
  }

  if (Array.isArray(responseData?.data)) return responseData.data;
  if (Array.isArray(responseData?.data?.data)) return responseData.data.data;

  return [];
}

export default function Usuarios() {
  const { authLoading, token, isAuthenticated } = useAuth();
  const [usuarios, setUsuarios] = useState([]);
  const [roles, setRoles] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [desactivando, setDesactivando] = useState('');
  const [error, setError] = useState('');
  const [errorDetalle, setErrorDetalle] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [modal, setModal] = useState({ open: false, usuario: null });
  const [form, setForm] = useState(formularioVacio);
  const [vista, setVista] = useState('usuarios');

  const cargarUsuarios = useCallback(async () => {
    setCargando(true);
    setErrorDetalle('');
    if (!localStorage.getItem('token')) {
      const detalle = '[SIN_TOKEN] No hay token en localStorage. Inicie sesión nuevamente.';
      if (import.meta.env.DEV) {
        console.error('Error al cargar usuarios:', detalle);
      }
      setError(detalle);
      setErrorDetalle(detalle);
      setCargando(false);
      return;
    }
    try {
      const response = await getUsuarios();
      const lista = extraerLista(response?.data ?? response, ['usuarios']);
      setUsuarios(lista);
    } catch (err) {
      const detalle = detalleError(err, 'No se pudo cargar la lista de usuarios.');
      if (import.meta.env.DEV) {
        console.error('Error al cargar usuarios:', err.response?.status, err.message);
      }
      setError(detalle);
      setErrorDetalle(detalle);
    } finally {
      setCargando(false);
    }
  }, []);

  const cargarRoles = useCallback(async () => {
    setErrorDetalle('');
    if (!localStorage.getItem('token')) {
      const detalle = '[SIN_TOKEN] No hay token en localStorage. Inicie sesión nuevamente.';
      if (import.meta.env.DEV) {
        console.error('Error al cargar roles:', detalle);
      }
      setError(detalle);
      setErrorDetalle(detalle);
      return;
    }
    try {
      const response = await getRoles();
      const lista = extraerLista(response?.data ?? response, ['roles']);
      setRoles(lista);
    } catch (err) {
      const detalle = detalleError(err, 'No se pudo cargar la lista de roles.');
      if (import.meta.env.DEV) {
        console.error('Error al cargar roles:', err.response?.status, err.message);
      }
      setError(detalle);
      setErrorDetalle(detalle);
    }
  }, []);

  useEffect(() => {
    if (authLoading || !isAuthenticated() || !Boolean(token || localStorage.getItem('token'))) {
      return undefined;
    }

    let activo = true;

    const inicializar = async () => {
      await cargarUsuarios();
      if (!activo) return;
      await cargarRoles();
    };

    inicializar();

    return () => {
      activo = false;
    };
  }, [authLoading, isAuthenticated, token, cargarUsuarios, cargarRoles]);

  const abrirNuevo = () => {
    const rolInicial = roles[0]?.id_rol ?? '';
    setForm({ ...formularioVacio, id_rol: rolInicial });
    setModal({ open: true, usuario: null });
    setError('');
    setMensaje('');
  };

  const abrirEdicion = (usuario) => {
    const idRolPrincipal = usuario.rol?.id_rol ?? '';
    setForm({
      nombres: usuario.nombres ?? '',
      apellidos: usuario.apellidos ?? '',
      telefono: usuario.telefono ?? '',
      ci: usuario.ci ?? '',
      email: usuario.email ?? '',
      password: '',
      id_rol: idRolPrincipal,
      foto_perfil: usuario.foto_perfil ?? '',
      fotoArchivo: null,
      activo: usuario.activo !== false,
    });
    setModal({ open: true, usuario });
    setError('');
    setMensaje('');
  };

  const cerrarModal = () => {
    setModal({ open: false, usuario: null });
    setForm(formularioVacio);
  };

  const actualizarCampo = (campo, valor) => {
    setForm((actual) => ({ ...actual, [campo]: valor }));
  };

  const guardar = async (evento) => {
    evento.preventDefault();

    const correo = form.email.trim();
    if (!correo.toLowerCase().endsWith('@gmail.com')) {
      setError('Por favor, ingrese un correo de Gmail (@gmail.com)');
      return;
    }

    const esNuevo = !modal.usuario;
    const payload = new FormData();

    payload.append('nombres', form.nombres.trim());
    payload.append('apellidos', form.apellidos.trim());
    payload.append('telefono', form.telefono.trim());
    payload.append('ci', form.ci.trim());
    payload.append('email', correo);
    payload.append('id_rol', form.id_rol);
    payload.append('activo', form.activo ? '1' : '0');

    if (esNuevo || form.password) {
      payload.append('password', form.password);
    }

    if (form.fotoArchivo) {
      payload.append('foto_perfil', form.fotoArchivo);
    }

    if (!esNuevo) {
      payload.append('_method', 'PUT');
    }

    setGuardando(true);
    setError('');
    setMensaje('');

    try {
      const respuesta = esNuevo
        ? await crearUsuario(payload)
        : await actualizarUsuario(modal.usuario.id_usuario, payload);
      cerrarModal();
      setMensaje(respuesta.mensaje ?? 'Usuario guardado correctamente.');
      await cargarUsuarios();
    } catch (err) {
      if (import.meta.env.DEV) {
        console.error('[Usuarios] Error al guardar usuario', {
          status: err.response?.status,
          message: err.message,
        });
      }
      setError(mensajeBackend(err, 'No se pudo guardar el usuario.'));
    } finally {
      setGuardando(false);
    }
  };

  const desactivar = async (usuario) => {
    if (!window.confirm(`¿Desea desactivar al usuario ${usuario.nombres} ${usuario.apellidos}?`)) return;

    setDesactivando(usuario.id_usuario);
    setError('');
    setMensaje('');

    try {
      const respuesta = await desactivarUsuario(usuario.id_usuario);
      setMensaje(respuesta.mensaje ?? 'Usuario desactivado correctamente.');
      await cargarUsuarios();
    } catch (err) {
      if (import.meta.env.DEV) {
        console.error('[Usuarios] Error al desactivar usuario', {
          status: err.response?.status,
          message: err.message,
        });
      }
      setError(mensajeBackend(err, 'No se pudo desactivar el usuario.'));
    } finally {
      setDesactivando('');
    }
  };

  const abrirGestionRoles = () => {
    setError('');
    setMensaje('');
    setVista('roles');
  };

  return (
    <div className="flex w-full min-w-0 flex-1 bg-slate-100">
      <Sidebar />
      <main className="w-full min-w-0 flex-1 p-4 md:p-8">
        <div className="mx-auto w-full max-w-7xl space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white p-4 shadow-sm sm:p-6">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              {vista !== 'usuarios' && (
                <BotonVolver
                  onClick={() => {
                    setError('');
                    setMensaje('');
                    setVista('usuarios');
                  }}
                />
              )}
              <h1 className="text-2xl font-bold text-slate-800">
                {vista === 'usuarios' ? 'Gestión de Usuarios' : 'Roles del Sistema'}
              </h1>
            </div>
            <p className="mt-2 text-sm text-slate-600">
              {vista === 'usuarios'
                ? 'Administre usuarios, roles asignados y estado de acceso al sistema.'
                : 'Los 4 roles institucionales son fijos (solo lectura). Consulte aquí sus permisos asignados.'}
            </p>
            {errorDetalle && (
              <p className="mt-2 text-sm font-medium text-red-600">{errorDetalle}</p>
            )}
          </div>
          {vista === 'usuarios' && (
            <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
              <button
                type="button"
                onClick={abrirGestionRoles}
                className="w-full min-h-11 rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 sm:w-auto"
              >
                Ver Roles
              </button>
              <button
                type="button"
                onClick={abrirNuevo}
                className="w-full min-h-11 rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 sm:w-auto"
              >
                Nuevo Usuario
              </button>
            </div>
          )}
        </div>

        {error && (
          <div className="rounded-xl bg-red-100 p-4 text-sm text-red-700">{error}</div>
        )}

        {mensaje && (
          <div className="rounded-xl bg-green-100 p-4 text-sm text-green-700">{mensaje}</div>
        )}

        {vista === 'roles' && (
          <section className="space-y-4">
            {roles.length === 0 ? (
              <div className="rounded-xl bg-white p-6 text-center text-sm text-slate-500 shadow-sm">
                No hay roles registrados en el sistema.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {roles.map((rol) => {
                  const permisosRol = rol.permisos ?? [];
                  const totalUsuarios = rol.usuarios_count ?? 0;
                  return (
                    <article
                      key={rol.id_rol}
                      className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
                    >
                      <div>
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <h2 className="text-lg font-bold text-slate-800">{rol.nombre}</h2>
                          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                            {totalUsuarios} {totalUsuarios === 1 ? 'usuario' : 'usuarios'}
                          </span>
                        </div>
                        <p className="mt-2 text-sm text-slate-600">
                          {rol.descripcion || 'Sin descripción.'}
                        </p>
                        <div className="mt-4">
                          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                            Permisos asignados ({permisosRol.length})
                          </p>
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {permisosRol.length > 0 ? (
                              permisosRol.map((permiso) => (
                                <span
                                  key={permiso.id_permiso}
                                  title={permiso.descripcion || permiso.nombre}
                                  className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700 border border-blue-200"
                                >
                                  {permiso.nombre}
                                </span>
                              ))
                            ) : (
                              <span className="text-xs text-slate-400">Sin permisos asignados</span>
                            )}
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {vista === 'usuarios' && (
          <div className="overflow-hidden rounded-xl bg-white shadow-sm">
            <div className="space-y-3 p-4 md:hidden">
              {cargando ? (
                <p className="py-6 text-center text-sm text-slate-500">Cargando usuarios…</p>
              ) : !usuarios.length ? (
                <p className="py-6 text-center text-sm text-slate-500">No se encontraron usuarios.</p>
              ) : (
                usuarios.map((usuario) => (
                  <article
                    key={usuario.id_usuario}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-sm shadow-xs"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-200 pb-2">
                      <div className="min-w-0">
                        <p className="break-words font-semibold text-slate-800">
                          {usuario.nombres ?? '—'} {usuario.apellidos ?? ''}
                        </p>
                        <p translate="no" className="notranslate font-mono text-xs text-slate-500">
                          C.I. {usuario.ci ?? '—'}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          usuario.activo !== false
                            ? 'bg-green-100 text-green-700'
                            : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {usuario.activo !== false ? 'Activo' : 'Inactivo'}
                      </span>
                    </div>

                    <dl className="mt-2.5 space-y-1.5 text-xs">
                      <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                        <div>
                          <dt className="font-semibold uppercase tracking-wide text-slate-500">Teléfono</dt>
                          <dd translate="no" className="notranslate text-slate-700">{usuario.telefono || '—'}</dd>
                        </div>
                        <div>
                          <dt className="font-semibold uppercase tracking-wide text-slate-500">Email</dt>
                          <dd className="break-all text-slate-700">{usuario.email ?? '—'}</dd>
                        </div>
                      </div>
                      <div>
                        <dt className="font-semibold uppercase tracking-wide text-slate-500">Rol</dt>
                        <dd className="mt-1 flex flex-wrap gap-1">
                          {nombresRoles(usuario).map((rolNombre, idx) => (
                            <span
                              key={`${usuario.id_usuario}-rol-movil-${rolNombre}`}
                              className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                                idx === 0
                                  ? 'bg-blue-100 text-blue-700'
                                  : 'border border-indigo-200 bg-indigo-50 text-indigo-700'
                              }`}
                            >
                              {rolNombre}
                            </span>
                          ))}
                        </dd>
                      </div>
                    </dl>

                    <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-200 pt-2.5">
                      <button
                        type="button"
                        onClick={() => abrirEdicion(usuario)}
                        className="min-h-10 w-full rounded-md bg-blue-600 px-3 py-2 text-xs font-medium text-white hover:bg-blue-700"
                      >
                        Editar
                      </button>
                      {usuario.activo !== false && (
                        <button
                          type="button"
                          onClick={() => desactivar(usuario)}
                          disabled={desactivando === usuario.id_usuario}
                          className="min-h-10 w-full rounded-md bg-red-600 px-3 py-2 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-50"
                        >
                          {desactivando === usuario.id_usuario ? 'Desactivando…' : 'Desactivar'}
                        </button>
                      )}
                    </div>
                  </article>
                ))
              )}
            </div>

            <div className="hidden w-full overflow-x-auto rounded-xl md:block">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Nombres</th>
                    <th className="px-4 py-3">Apellidos</th>
                    <th className="whitespace-nowrap px-4 py-3">Teléfono</th>
                    <th className="whitespace-nowrap px-4 py-3">C.I.</th>
                    <th className="px-4 py-3">Email</th>
                    <th className="px-4 py-3">Rol</th>
                    <th className="whitespace-nowrap px-4 py-3">Estado</th>
                    <th className="px-4 py-3">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {cargando && (
                    <tr>
                      <td colSpan="8" className="px-4 py-6 text-center text-slate-500">
                        Cargando usuarios…
                      </td>
                    </tr>
                  )}

                  {!cargando && !usuarios.length && (
                    <tr>
                      <td colSpan="8" className="px-4 py-6 text-center text-slate-500">
                        No se encontraron usuarios.
                      </td>
                    </tr>
                  )}

                  {!cargando && usuarios.map((usuario) => (
                    <tr key={usuario.id_usuario}>
                      <td className="break-words px-4 py-3 font-medium text-slate-800">{usuario.nombres ?? '—'}</td>
                      <td className="break-words px-4 py-3 text-slate-600">{usuario.apellidos ?? '—'}</td>
                      <td translate="no" className="notranslate whitespace-nowrap px-4 py-3 text-slate-600">{usuario.telefono || '—'}</td>
                      <td translate="no" className="notranslate whitespace-nowrap px-4 py-3 text-slate-600">{usuario.ci ?? '—'}</td>
                      <td className="break-all px-4 py-3 text-slate-600">{usuario.email ?? '—'}</td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1">
                          {nombresRoles(usuario).map((rolNombre, idx) => (
                            <span
                              key={`${usuario.id_usuario}-rol-${rolNombre}`}
                              className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${
                                idx === 0
                                  ? 'bg-blue-100 text-blue-700'
                                  : 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                              }`}
                            >
                              {rolNombre}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <span
                          className={`rounded-full px-2 py-1 text-xs font-medium ${
                            usuario.activo !== false
                              ? 'bg-green-100 text-green-700'
                              : 'bg-slate-200 text-slate-600'
                          }`}
                        >
                          {usuario.activo !== false ? 'Activo' : 'Inactivo'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => abrirEdicion(usuario)}
                            className="min-h-9 whitespace-nowrap rounded-md bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
                          >
                            Editar
                          </button>
                          {usuario.activo !== false && (
                            <button
                              type="button"
                              onClick={() => desactivar(usuario)}
                              disabled={desactivando === usuario.id_usuario}
                              className="min-h-9 whitespace-nowrap rounded-md bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-50"
                            >
                              {desactivando === usuario.id_usuario ? 'Desactivando…' : 'Desactivar'}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
        </div>
      </main>

      {modal.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto overscroll-contain bg-black/40 p-3 sm:p-4">
          <div className="w-[95vw] max-w-2xl max-h-[90vh] overflow-y-auto rounded-xl bg-white p-4 shadow-xl sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0">
                <h2 className="text-xl font-bold text-slate-800">
                  {modal.usuario ? 'Editar usuario' : 'Nuevo Usuario'}
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  {modal.usuario
                    ? `C.I. ${modal.usuario.ci}`
                    : 'Complete los datos para crear un usuario del sistema.'}
                </p>
              </div>
              <button
                type="button"
                onClick={cerrarModal}
                className="min-h-11 min-w-11 shrink-0 rounded-md p-2 text-slate-500 hover:bg-slate-100"
                aria-label="Cerrar"
              >
                ✕
              </button>
            </div>

            {error && (
              <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                {error}
              </div>
            )}

            <form onSubmit={guardar} className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
              <label className="text-sm">
                <span className="block text-slate-600">Nombres *</span>
                <input
                  required
                  value={form.nombres}
                  onChange={(evento) => actualizarCampo('nombres', evento.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                />
              </label>

              <label className="text-sm">
                <span className="block text-slate-600">Apellidos *</span>
                <input
                  required
                  value={form.apellidos}
                  onChange={(evento) => actualizarCampo('apellidos', evento.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                />
              </label>

              <label className="text-sm">
                <span className="block text-slate-600">Número de celular</span>
                <input
                  type="tel"
                  maxLength={20}
                  value={form.telefono}
                  onChange={(evento) => actualizarCampo('telefono', evento.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                />
              </label>

              <label className="text-sm">
                <span className="block text-slate-600">C.I. *</span>
                <input
                  required
                  value={form.ci}
                  onChange={(evento) => actualizarCampo('ci', evento.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                />
              </label>

              <label className="text-sm">
                <span className="block text-slate-600">Email *</span>
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(evento) => actualizarCampo('email', evento.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                />
              </label>

              <label className="text-sm">
                <span className="block text-slate-600">
                  Contraseña {modal.usuario ? '(opcional)' : '*'}
                </span>
                <input
                  type="password"
                  required={!modal.usuario}
                  minLength={8}
                  value={form.password}
                  onChange={(evento) => actualizarCampo('password', evento.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                />
              </label>

              <label className="text-sm">
                <span className="block text-slate-600">Rol principal *</span>
                <select
                  required
                  value={form.id_rol}
                  onChange={(evento) => actualizarCampo('id_rol', evento.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                >
                  <option value="">Seleccione un rol</option>
                  {roles.map((rol) => (
                    <option key={rol.id_rol} value={rol.id_rol}>
                      {rol.nombre}
                    </option>
                  ))}
                </select>
              </label>

              <label className="text-sm md:col-span-2">
                <span className="block text-slate-600">Foto de perfil</span>
                {modal.usuario?.foto_perfil && (
                  <img
                    src={STORAGE_BASE_URL + modal.usuario.foto_perfil}
                    alt="Foto actual"
                    className="mt-2 h-12 w-12 rounded-full object-cover"
                  />
                )}
                <input
                  type="file"
                  accept="image/*"
                  onChange={(evento) => actualizarCampo('fotoArchivo', evento.target.files?.[0] ?? null)}
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                />
              </label>

              <label className="flex items-center gap-2 text-sm md:col-span-2">
                <input
                  type="checkbox"
                  checked={form.activo}
                  onChange={(evento) => actualizarCampo('activo', evento.target.checked)}
                />
                Usuario activo
              </label>

              <div className="flex flex-col gap-2 sm:flex-row sm:justify-end md:col-span-2">
                <button
                  type="button"
                  onClick={cerrarModal}
                  className="min-h-11 w-full rounded-md border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-100 sm:w-auto"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardando}
                  className="min-h-11 w-full rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50 sm:w-auto"
                >
                  {guardando ? 'Guardando…' : 'Guardar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
