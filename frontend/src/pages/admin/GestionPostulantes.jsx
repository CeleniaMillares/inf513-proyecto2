import { useCallback, useEffect, useState } from 'react';
import Sidebar from '../../components/layout/Sidebar';
import { actualizarPostulante, getPostulantes } from '../../services/postulanteService';
import { confirmarExpediente, getOpcionesVentanilla } from '../../services/expedienteService';

function mensajeBackend(error, porDefecto) {
  const data = error?.response?.data;
  if (data?.mensaje) return data.mensaje;
  if (data?.errors && typeof data.errors === 'object') {
    return Object.values(data.errors).flat().join(' ');
  }
  if (data?.message && /[áéíóúñ¿¡]/i.test(data.message)) return data.message;
  return porDefecto;
}

const formularioVacio = {
  ci: '',
  nombres: '',
  apellidos: '',
  email: '',
  telefono: '',
  colegio_procedencia: '',
  id_carrera: '',
  id_gestion: '',
  id_tipo_tramite: '',
};

export default function GestionPostulantes() {
  const [busqueda, setBusqueda] = useState('');
  const [terminoAplicado, setTerminoAplicado] = useState('');
  const [pagina, setPagina] = useState(1);
  const [postulantes, setPostulantes] = useState([]);
  const [paginacion, setPaginacion] = useState(null);
  const [catalogo, setCatalogo] = useState({ carreras: [], gestiones: [], tipos_tramite: [] });
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [codigoGenerado, setCodigoGenerado] = useState('');
  const [modal, setModal] = useState({ open: false, postulante: null });
  const [form, setForm] = useState(formularioVacio);

  const cargar = useCallback(async (q, paginaDestino) => {
    setCargando(true);
    setError('');
    try {
      const respuesta = await getPostulantes({ q, page: paginaDestino });
      setPostulantes(respuesta.postulantes);
      setPaginacion(respuesta.paginacion);
    } catch (err) {
      setError(mensajeBackend(err, 'No se pudo cargar la lista de postulantes.'));
    } finally {
      setCargando(false);
    }
  }, []);

  const cargarCatalogo = useCallback(async () => {
    try {
      const opciones = await getOpcionesVentanilla();
      setCatalogo({
        carreras: opciones.carreras ?? [],
        gestiones: opciones.gestiones ?? [],
        tipos_tramite: opciones.tipos_tramite ?? [],
      });
    } catch (err) {
      setError(mensajeBackend(err, 'No se pudo cargar el catálogo de ventanilla.'));
    }
  }, []);

  useEffect(() => {
    cargar('', 1);
    cargarCatalogo();
  }, [cargar, cargarCatalogo]);

  const handleBuscar = (evento) => {
    evento.preventDefault();
    const valor = busqueda.trim();
    setTerminoAplicado(valor);
    setPagina(1);
    setMensaje('');
    setCodigoGenerado('');
    cargar(valor, 1);
  };

  const cambiarPagina = (destino) => {
    if (destino < 1 || (paginacion && destino > paginacion.ultima_pagina)) return;
    setPagina(destino);
    cargar(terminoAplicado, destino);
  };

  const abrirEdicion = (postulante) => {
    setForm({
      ...formularioVacio,
      ci: postulante.ci ?? '',
      nombres: postulante.nombres ?? '',
      apellidos: postulante.apellidos ?? '',
      email: postulante.email ?? '',
      telefono: postulante.telefono ?? '',
      colegio_procedencia: postulante.colegio_procedencia ?? '',
    });
    setModal({ open: true, postulante });
    setError('');
    setMensaje('');
  };

  const abrirNuevo = () => {
    setForm(formularioVacio);
    setModal({ open: true, postulante: null });
    setError('');
    setMensaje('');
  };

  const cerrarModal = () => setModal({ open: false, postulante: null });

  const guardar = async (evento) => {
    evento.preventDefault();

    const esNuevo = !modal.postulante;
    const datosEdicion = { ...form };
    ['ci', 'id_carrera', 'id_gestion', 'id_tipo_tramite'].forEach((campo) => delete datosEdicion[campo]);

    setGuardando(true);
    setError('');
    setMensaje('');
    setCodigoGenerado('');

    try {
      let respuesta;
      if (esNuevo) {
        respuesta = await confirmarExpediente({
          ci: form.ci,
          nombres: form.nombres,
          apellidos: form.apellidos,
          email: form.email || null,
          telefono: form.telefono || null,
          colegio_procedencia: form.colegio_procedencia || null,
          id_carrera: form.id_carrera,
          id_gestion: form.id_gestion,
          id_tipo_tramite: form.id_tipo_tramite,
        });
        setMensaje('Expediente generado correctamente.');
        setCodigoGenerado(respuesta.expediente?.codigo_expediente ?? '');
      } else {
        respuesta = await actualizarPostulante(modal.postulante.id_postulante, datosEdicion);
        setMensaje(respuesta.mensaje ?? 'Datos del postulante actualizados correctamente.');
      }

      cerrarModal();

      if (esNuevo) {
        setBusqueda('');
        setTerminoAplicado('');
        setPagina(1);
        await cargar('', 1);
      } else {
        await cargar(terminoAplicado, pagina);
      }
    } catch (err) {
      setError(mensajeBackend(err, 'No se pudo guardar el postulante.'));
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="flex-1 bg-slate-100 flex">
      <Sidebar />
      <main className="min-w-0 flex-1 space-y-6 p-4 md:p-8">
        <div className="rounded-xl bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-slate-800">Gestión de Postulantes</h1>
              <p className="mt-2 text-sm text-slate-600">
                Consulte, registre y actualice los datos personales de los postulantes.
              </p>
            </div>
            <button
              type="button"
              onClick={abrirNuevo}
              className="w-full min-h-11 rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 sm:w-auto"
            >
              Nuevo Postulante
            </button>
          </div>
        </div>

        {mensaje && (
          <div className="rounded-xl bg-green-100 p-4 text-sm text-green-700">{mensaje}</div>
        )}

        {codigoGenerado && (
          <div className="rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800">
            <span className="block text-xs font-semibold uppercase tracking-wide">Código de expediente generado</span>
            <strong className="mt-1 block text-xl">{codigoGenerado}</strong>
          </div>
        )}

        {error && (
          <div className="rounded-xl bg-red-100 p-4 text-sm text-red-700">{error}</div>
        )}

        <section className="rounded-xl bg-white p-6 shadow-sm">
          <form onSubmit={handleBuscar} className="flex flex-col gap-3 sm:flex-row">
            <input
              type="search"
              value={busqueda}
              onChange={(evento) => setBusqueda(evento.target.value)}
              placeholder="C.I., nombres o apellidos"
              aria-label="Buscar postulantes"
              className="w-full min-w-0 flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="w-full rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 sm:w-auto"
            >
              Buscar
            </button>
          </form>
        </section>

        <div className="overflow-x-auto rounded-xl bg-white shadow-sm">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">C.I.</th>
                <th className="px-4 py-3">Nombres</th>
                <th className="px-4 py-3">Apellidos</th>
                <th className="px-4 py-3">Correo</th>
                <th className="px-4 py-3">Teléfono</th>
                <th className="px-4 py-3">Colegio de procedencia</th>
                <th className="px-4 py-3">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {cargando && (
                <tr>
                  <td colSpan="7" className="px-4 py-6 text-center text-slate-500">
                    Cargando postulantes…
                  </td>
                </tr>
              )}

              {!cargando && !postulantes.length && (
                <tr>
                  <td colSpan="7" className="px-4 py-6 text-center text-slate-500">
                    No se encontraron postulantes.
                  </td>
                </tr>
              )}

              {!cargando &&
                postulantes.map((postulante) => (
                  <tr key={postulante.id_postulante}>
                    <td className="px-4 py-3 font-medium text-slate-800">{postulante.ci}</td>
                    <td className="px-4 py-3 text-slate-600">{postulante.nombres}</td>
                    <td className="px-4 py-3 text-slate-600">{postulante.apellidos}</td>
                    <td className="px-4 py-3 text-slate-600">{postulante.email || '—'}</td>
                    <td className="px-4 py-3 text-slate-600">{postulante.telefono || '—'}</td>
                    <td className="px-4 py-3 text-slate-600">
                      {postulante.colegio_procedencia || '—'}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => abrirEdicion(postulante)}
                        className="rounded-md bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
                      >
                        Editar
                      </button>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>

        {paginacion && (
          <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-slate-600">
            <span>
              Página {paginacion.pagina_actual} de {paginacion.ultima_pagina} ·{' '}
              {paginacion.total} postulantes
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={pagina <= 1}
                onClick={() => cambiarPagina(pagina - 1)}
                className="rounded-md border border-slate-300 px-3 py-1.5 hover:bg-slate-100 disabled:opacity-50"
              >
                Anterior
              </button>
              <button
                type="button"
                disabled={paginacion.pagina_actual >= paginacion.ultima_pagina}
                onClick={() => cambiarPagina(pagina + 1)}
                className="rounded-md border border-slate-300 px-3 py-1.5 hover:bg-slate-100 disabled:opacity-50"
              >
                Siguiente
              </button>
            </div>
          </div>
        )}
      </main>

      {modal.open && (
        <div className="fixed inset-0 z-40 flex items-start justify-center overflow-y-auto overscroll-contain bg-black/40 p-4">
          <div className="my-auto w-full max-w-lg rounded-xl bg-white p-4 shadow-xl sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold text-slate-800">
                  {modal.postulante ? 'Editar postulante' : 'Nuevo Postulante'}
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  {modal.postulante
                    ? `C.I. ${modal.postulante.ci}`
                    : 'Registre los datos personales y genere su expediente.'}
                </p>
              </div>
              <button
                type="button"
                onClick={cerrarModal}
                className="rounded-md px-2 py-1 text-slate-500 hover:bg-slate-100"
                aria-label="Cerrar"
              >
                ✕
              </button>
            </div>

            <form onSubmit={guardar} className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
              <label className="text-sm">
                <span className="block text-slate-600">C.I. *</span>
                <input
                  required
                  disabled={Boolean(modal.postulante)}
                  value={form.ci}
                  onChange={(evento) => setForm((actual) => ({ ...actual, ci: evento.target.value }))}
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 disabled:bg-slate-100"
                />
              </label>
              <label className="text-sm">
                <span className="block text-slate-600">Nombres *</span>
                <input
                  required
                  value={form.nombres}
                  onChange={(evento) => setForm((actual) => ({ ...actual, nombres: evento.target.value }))}
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                />
              </label>
              <label className="text-sm">
                <span className="block text-slate-600">Apellidos *</span>
                <input
                  required
                  value={form.apellidos}
                  onChange={(evento) => setForm((actual) => ({ ...actual, apellidos: evento.target.value }))}
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                />
              </label>
              <label className="text-sm">
                <span className="block text-slate-600">Correo electrónico</span>
                <input
                  type="email"
                  value={form.email}
                  onChange={(evento) => setForm((actual) => ({ ...actual, email: evento.target.value }))}
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                />
              </label>
              <label className="text-sm">
                <span className="block text-slate-600">Teléfono</span>
                <input
                  value={form.telefono}
                  onChange={(evento) => setForm((actual) => ({ ...actual, telefono: evento.target.value }))}
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                />
              </label>
              <label className="text-sm">
                <span className="block text-slate-600">Colegio de procedencia</span>
                <input
                  value={form.colegio_procedencia}
                  onChange={(evento) =>
                    setForm((actual) => ({ ...actual, colegio_procedencia: evento.target.value }))
                  }
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                />
              </label>

              {!modal.postulante && (
                <>
                  <label className="text-sm">
                    <span className="block text-slate-600">Carrera *</span>
                    <select
                      required
                      value={form.id_carrera}
                      onChange={(evento) => setForm((actual) => ({ ...actual, id_carrera: evento.target.value }))}
                      className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                    >
                      <option value="">Seleccione una carrera</option>
                      {catalogo.carreras.map((carrera) => (
                        <option key={carrera.id_carrera} value={carrera.id_carrera}>
                          {carrera.nombre}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="text-sm">
                    <span className="block text-slate-600">Gestión *</span>
                    <select
                      required
                      value={form.id_gestion}
                      onChange={(evento) => setForm((actual) => ({ ...actual, id_gestion: evento.target.value }))}
                      className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                    >
                      <option value="">Seleccione una gestión</option>
                      {catalogo.gestiones.map((gestion) => (
                        <option key={gestion.id_gestion} value={gestion.id_gestion}>
                          {gestion.nombre}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="text-sm md:col-span-2">
                    <span className="block text-slate-600">Tipo de trámite *</span>
                    <select
                      required
                      value={form.id_tipo_tramite}
                      onChange={(evento) =>
                        setForm((actual) => ({ ...actual, id_tipo_tramite: evento.target.value }))
                      }
                      className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                    >
                      <option value="">Seleccione un tipo de trámite</option>
                      {catalogo.tipos_tramite.map((tipo) => (
                        <option key={tipo.id_tipo_tramite} value={tipo.id_tipo_tramite}>
                          {tipo.nombre}
                        </option>
                      ))}
                    </select>
                  </label>
                </>
              )}

              <div className="flex flex-col gap-2 sm:flex-row sm:justify-end md:col-span-2">
                <button
                  type="button"
                  onClick={cerrarModal}
                  className="w-full min-h-11 rounded-md border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-100 sm:w-auto"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardando}
                  className="w-full min-h-11 rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50 sm:w-auto"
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
