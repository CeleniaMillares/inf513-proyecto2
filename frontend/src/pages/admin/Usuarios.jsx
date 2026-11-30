import { useCallback, useEffect, useState } from 'react';
import Sidebar from '../../components/layout/Sidebar';
import {
  actualizarRol,
  actualizarUsuario,
  crearRol,
  crearUsuario,
  desactivarUsuario,
  eliminarRol,
  getRoles,
  getUsuarios,
} from '../../services/usuarioService';
import { getPermisos } from '../../services/permisoService';

const STORAGE_BASE_URL = 'http://127.0.0.1:8001/storage/';

const formularioVacio = {
  nombres: '',
  apellidos: '',
  ci: '',
  email: '',
  password: '',
  id_rol: '',
  foto_perfil: '',
  fotoArchivo: null,
  activo: true,
};

const rolVacio = { nombre: '', descripcion: '', id_permisos: [] };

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

function nombreRol(usuario) {
  return usuario.rol?.nombre ?? usuario.roles?.[0]?.nombre ?? '—';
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
  const [usuarios, setUsuarios] = useState([]);
  const [roles, setRoles] = useState([]);
  const [permisos, setPermisos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [desactivando, setDesactivando] = useState('');
  const [error, setError] = useState('');
  const [errorDetalle, setErrorDetalle] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [modal, setModal] = useState({ open: false, usuario: null });
  const [form, setForm] = useState(formularioVacio);
  const [verRoles, setVerRoles] = useState(false);
  const [rolForm, setRolForm] = useState(rolVacio);
  const [rolEditando, setRolEditando] = useState(null);
  const [guardandoRol, setGuardandoRol] = useState(false);

  const cargarUsuarios = useCallback(async () => {
    setCargando(true);
    setErrorDetalle('');
    if (!localStorage.getItem('token')) {
      const detalle = '[SIN_TOKEN] No hay token en localStorage. Inicie sesión nuevamente.';
      console.error('Error al cargar usuarios:', detalle);
      setError(detalle);
      setErrorDetalle(detalle);
      setCargando(false);
      return;
    }
    try {
      const response = await getUsuarios();
      console.log('Usuarios:', response.data);
      const lista = extraerLista(response?.data ?? response, ['usuarios']);
      console.log('Usuarios cargados:', lista.length);
      setUsuarios(lista);
    } catch (err) {
      const detalle = detalleError(err, 'No se pudo cargar la lista de usuarios.');
      console.error('Error al cargar usuarios:', err.response?.data || err.message, detalle);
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
      console.error('Error al cargar roles:', detalle);
      setError(detalle);
      setErrorDetalle(detalle);
      return;
    }
    try {
      const response = await getRoles();
      console.log('Roles:', response.data);
      const lista = extraerLista(response?.data ?? response, ['roles']);
      console.log('Roles cargados:', lista.length);
      setRoles(lista);
    } catch (err) {
      const detalle = detalleError(err, 'No se pudo cargar la lista de roles.');
      console.error('Error al cargar roles:', err.response?.data || err.message, detalle);
      setError(detalle);
      setErrorDetalle(detalle);
    }
  }, []);

  const cargarPermisos = useCallback(async () => {
    setErrorDetalle('');
    if (!localStorage.getItem('token')) {
      const detalle = '[SIN_TOKEN] No hay token en localStorage. Inicie sesión nuevamente.';
      console.error('Error al cargar permisos:', detalle);
      setError(detalle);
      setErrorDetalle(detalle);
      return;
    }
    try {
      const response = await getPermisos();
      console.log('Permisos:', response.data);
      const lista = extraerLista(response?.data ?? response, ['permisos']);
      console.log('Permisos cargados:', lista.length);
      setPermisos(lista);
    } catch (err) {
      const detalle = detalleError(err, 'No se pudo cargar la lista de permisos.');
      console.error('Error al cargar permisos:', err.response?.data || err.message, detalle);
      setError(detalle);
      setErrorDetalle(detalle);
    }
  }, []);

  useEffect(() => {
    cargarUsuarios();
    cargarRoles();
    cargarPermisos();
  }, [cargarUsuarios, cargarRoles, cargarPermisos]);

  const abrirNuevo = () => {
    setForm({ ...formularioVacio, id_rol: roles[0]?.id_rol ?? '' });
    setModal({ open: true, usuario: null });
    setError('');
    setMensaje('');
  };

  const abrirEdicion = (usuario) => {
    setForm({
      nombres: usuario.nombres ?? '',
      apellidos: usuario.apellidos ?? '',
      ci: usuario.ci ?? '',
      email: usuario.email ?? '',
      password: '',
      id_rol: usuario.rol?.id_rol ?? usuario.roles?.[0]?.id_rol ?? '',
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
      console.error('[Usuarios] Error al guardar usuario', {
        status: err.response?.status,
        data: err.response?.data,
        message: err.message,
      });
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
      console.error('[Usuarios] Error al desactivar usuario', {
        status: err.response?.status,
        data: err.response?.data,
        message: err.message,
      });
      setError(mensajeBackend(err, 'No se pudo desactivar el usuario.'));
    } finally {
      setDesactivando('');
    }
  };

  const guardarRol = async (evento) => {
    evento.preventDefault();
    setGuardandoRol(true);
    setError('');
    setMensaje('');

    const payloadRol = {
      nombre: rolForm.nombre.trim(),
      descripcion: rolForm.descripcion.trim() || null,
      id_permisos: rolForm.id_permisos ?? [],
    };

    console.log('[Usuarios] Guardando rol', payloadRol);
    try {
      const respuesta = rolEditando
        ? await actualizarRol(rolEditando.id_rol, payloadRol)
        : await crearRol(payloadRol);
      setRolForm(rolVacio);
      setRolEditando(null);
      setMensaje(respuesta.mensaje ?? 'Rol guardado correctamente.');
      await cargarRoles();
    } catch (err) {
      console.error('[Usuarios] Error al guardar rol', {
        status: err.response?.status,
        data: err.response?.data,
        message: err.message,
      });
      setError(mensajeBackend(err, 'No se pudo guardar el rol.'));
    } finally {
      setGuardandoRol(false);
    }
  };

  const eliminarRolSeleccionado = async (rol) => {
    if (!window.confirm(`¿Desea eliminar el rol ${rol.nombre}?`)) return;

    setError('');
    setMensaje('');

    try {
      const respuesta = await eliminarRol(rol.id_rol);
      if (rolEditando?.id_rol === rol.id_rol) {
        setRolEditando(null);
        setRolForm(rolVacio);
      }
      setMensaje(respuesta.mensaje ?? 'Rol eliminado correctamente.');
      await cargarRoles();
    } catch (err) {
      console.error('[Usuarios] Error al eliminar rol', {
        status: err.response?.status,
        data: err.response?.data,
        message: err.message,
      });
      setError(mensajeBackend(err, 'No se pudo eliminar el rol.'));
    }
  };

  return (
    <div className="flex-1 bg-slate-100 flex">
      <Sidebar />
      <main className="min-w-0 flex-1 space-y-6 p-4 md:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white p-6 shadow-sm">
          <div>
            <h1 className="text-2xl font-bold text-slate-800">Gestión de Usuarios</h1>
            <p className="mt-2 text-sm text-slate-600">
              Administre usuarios, roles asignados y estado de acceso al sistema.
            </p>
            {errorDetalle && (
              <p className="mt-2 text-sm font-medium text-red-600">{errorDetalle}</p>
            )}
          </div>
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
            <button
              type="button"
              onClick={() => setVerRoles((actual) => !actual)}
              className="w-full min-h-11 rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 sm:w-auto"
            >
              {verRoles ? 'Ocultar Roles' : 'Gestionar Roles'}
            </button>
            <button
              type="button"
              onClick={abrirNuevo}
              className="w-full min-h-11 rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 sm:w-auto"
            >
              Nuevo Usuario
            </button>
          </div>
        </div>

        {error && (
          <div className="rounded-xl bg-red-100 p-4 text-sm text-red-700">{error}</div>
        )}

        {mensaje && (
          <div className="rounded-xl bg-green-100 p-4 text-sm text-green-700">{mensaje}</div>
        )}

        {verRoles && (
          <section className="rounded-xl bg-white p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-800">Gestionar Roles</h2>
                <p className="mt-1 text-sm text-slate-600">
                  Cree, edite o elimine roles disponibles para los usuarios del sistema.
                </p>
              </div>
            </div>

            <form onSubmit={guardarRol} className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 md:items-end xl:grid-cols-[1fr,2fr,auto]">
              <label className="text-sm">
                <span className="block text-slate-600">Nombre *</span>
                <input
                  required
                  value={rolForm.nombre}
                  onChange={(evento) => setRolForm((actual) => ({ ...actual, nombre: evento.target.value }))}
                  placeholder="Ej. Pasante"
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                />
              </label>
              <label className="text-sm">
                <span className="block text-slate-600">Descripción</span>
                <input
                  value={rolForm.descripcion}
                  onChange={(evento) => setRolForm((actual) => ({ ...actual, descripcion: evento.target.value }))}
                  placeholder="Descripción opcional del rol"
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                />
              </label>
              <fieldset className="text-sm md:col-span-2 xl:col-span-3">
                <legend className="text-slate-600">Permisos</legend>
                <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {permisos.map((permiso) => (
                    <label key={permiso.id_permiso} className="flex items-start gap-2 rounded-md border border-slate-200 p-2">
                      <input
                        type="checkbox"
                        checked={(rolForm.id_permisos ?? []).includes(permiso.id_permiso)}
                        onChange={(evento) => {
                          const seleccionados = evento.target.checked
                            ? [...(rolForm.id_permisos ?? []), permiso.id_permiso]
                            : (rolForm.id_permisos ?? []).filter((id) => id !== permiso.id_permiso);
                          setRolForm((actual) => ({ ...actual, id_permisos: seleccionados }));
                        }}
                        className="mt-0.5"
                      />
                      <span>
                        <span className="block font-medium text-slate-700">{permiso.nombre}</span>
                        <span className="block text-xs text-slate-500">{permiso.descripcion}</span>
                      </span>
                    </label>
                  ))}
                  {!permisos.length && <span className="text-slate-500">No hay permisos disponibles.</span>}
                </div>
              </fieldset>
              <div className="flex flex-col gap-2 sm:col-span-2 sm:flex-row xl:col-span-3">
                {rolEditando && (
                  <button
                    type="button"
                    onClick={() => {
                      setRolEditando(null);
                      setRolForm(rolVacio);
                    }}
                    className="w-full rounded-md border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-100 sm:w-auto"
                  >
                    Cancelar
                  </button>
                )}
                <button
                  type="submit"
                  disabled={guardandoRol}
                  className="w-full rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50 sm:w-auto"
                >
                  {guardandoRol ? 'Guardando…' : rolEditando ? 'Actualizar' : 'Crear Rol'}
                </button>
              </div>
            </form>

            <div className="mt-5 overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Nombre</th>
                    <th className="px-4 py-3">Descripción</th>
                    <th className="px-4 py-3">Permisos</th>
                    <th className="px-4 py-3">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {roles.map((rol) => (
                    <tr key={rol.id_rol}>
                      <td className="px-4 py-3 font-medium text-slate-800">{rol.nombre}</td>
                      <td className="px-4 py-3 text-slate-600">{rol.descripcion || '—'}</td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1">
                          {(rol.permisos ?? []).map((permiso) => (
                            <span key={permiso.id_permiso} className="rounded-full bg-blue-100 px-2 py-1 text-xs text-blue-700">
                              {permiso.nombre}
                            </span>
                          ))}
                          {!(rol.permisos ?? []).length && <span className="text-slate-400">Sin permisos</span>}
                        </div>
                      </td>
                      <td className="px-4 py-3 space-x-2">
                        <button
                          type="button"
                          onClick={() => {
                            setRolEditando(rol);
                            setRolForm({
                              nombre: rol.nombre ?? '',
                              descripcion: rol.descripcion ?? '',
                              id_permisos: (rol.permisos ?? []).map((permiso) => permiso.id_permiso),
                            });
                          }}
                          className="rounded-md bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
                        >
                          Editar
                        </button>
                        <button
                          type="button"
                          onClick={() => eliminarRolSeleccionado(rol)}
                          className="rounded-md bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700"
                        >
                          Eliminar
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        <div className="overflow-x-auto rounded-xl bg-white shadow-sm">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Nombres</th>
                <th className="px-4 py-3">Apellidos</th>
                <th className="px-4 py-3">C.I.</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Rol</th>
                <th className="px-4 py-3">Estado</th>
                <th className="px-4 py-3">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {cargando && (
                <tr>
                  <td colSpan="7" className="px-4 py-6 text-center text-slate-500">
                    Cargando usuarios…
                  </td>
                </tr>
              )}

              {!cargando && !usuarios.length && (
                <tr>
                  <td colSpan="7" className="px-4 py-6 text-center text-slate-500">
                    No se encontraron usuarios.
                  </td>
                </tr>
              )}

              {!cargando && usuarios.map((usuario) => (
                <tr key={usuario.id_usuario}>
                  <td className="px-4 py-3 font-medium text-slate-800">{usuario.nombres ?? '—'}</td>
                  <td className="px-4 py-3 text-slate-600">{usuario.apellidos ?? '—'}</td>
                  <td className="px-4 py-3 text-slate-600">{usuario.ci ?? '—'}</td>
                  <td className="px-4 py-3 text-slate-600">{usuario.email ?? '—'}</td>
                  <td className="px-4 py-3 text-slate-600">{nombreRol(usuario)}</td>
                  <td className="px-4 py-3">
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
                  <td className="px-4 py-3 space-x-2">
                    <button
                      type="button"
                      onClick={() => abrirEdicion(usuario)}
                      className="rounded-md bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
                    >
                      Editar
                    </button>
                    {usuario.activo !== false && (
                      <button
                        type="button"
                        onClick={() => desactivar(usuario)}
                        disabled={desactivando === usuario.id_usuario}
                        className="rounded-md bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-50"
                      >
                        {desactivando === usuario.id_usuario ? 'Desactivando…' : 'Desactivar'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </main>

      {modal.open && (
        <div className="fixed inset-0 z-40 flex items-start justify-center overflow-y-auto overscroll-contain bg-black/40 p-4">
          <div className="my-auto w-full max-w-xl rounded-xl bg-white p-4 shadow-xl sm:p-6">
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
                <span className="block text-slate-600">Rol *</span>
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
                  className="w-full rounded-md border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-100 sm:w-auto"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardando}
                  className="w-full rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50 sm:w-auto"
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
