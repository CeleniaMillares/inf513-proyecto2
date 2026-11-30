import { useCallback, useEffect, useState } from 'react';
import Sidebar from '../../components/layout/Sidebar';
import { actualizarPostulante, crearPostulante, getPostulantes } from '../../services/postulanteService';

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
};

export default function GestionPostulantes() {
  const [busqueda, setBusqueda] = useState('');
  const [terminoAplicado, setTerminoAplicado] = useState('');
  const [pagina, setPagina] = useState(1);
  const [postulantes, setPostulantes] = useState([]);
  const [paginacion, setPaginacion] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const [mensaje, setMensaje] = useState('');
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

  useEffect(() => {
    cargar('', 1);
  }, [cargar]);

  const handleBuscar = (evento) => {
    evento.preventDefault();
    const valor = busqueda.trim();
    setTerminoAplicado(valor);
    setPagina(1);
    setMensaje('');
    cargar(valor, 1);
  };

  const cambiarPagina = (destino) => {
    if (destino < 1 || (paginacion && destino > paginacion.ultima_pagina)) return;
    setPagina(destino);
    cargar(terminoAplicado, destino);
  };

  const abrirEdicion = (postulante) => {
    setForm({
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
    delete datosEdicion.ci;

    setGuardando(true);
    setError('');
    setMensaje('');

    try {
      let respuesta;
      if (esNuevo) {
        respuesta = await crearPostulante(form);
      } else {
        respuesta = await actualizarPostulante(modal.postulante.id_postulante, datosEdicion);
      }

      cerrarModal();
      setMensaje(respuesta.mensaje ?? 'Postulante guardado correctamente.');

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
      <main className="flex-1 p-8 space-y-6">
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
              className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              Nuevo Postulante
            </button>
          </div>
        </div>

        {mensaje && (
          <div className="rounded-xl bg-green-100 p-4 text-sm text-green-700">{mensaje}</div>
        )}

        {error && (
          <div className="rounded-xl bg-red-100 p-4 text-sm text-red-700">{error}</div>
        )}

        <section className="rounded-xl bg-white p-6 shadow-sm">
          <form onSubmit={handleBuscar} className="flex flex-wrap gap-3">
            <input
              type="search"
              value={busqueda}
              onChange={(evento) => setBusqueda(evento.target.value)}
              placeholder="C.I., nombres o apellidos"
              aria-label="Buscar postulantes"
              className="min-w-72 flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              Buscar
            </button>
          </form>
        </section>

        <div className="overflow-x-auto rounded-xl bg-white shadow-sm">
          <table className="w-full text-left text-sm">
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
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold text-slate-800">
                  {modal.postulante ? 'Editar postulante' : 'Nuevo Postulante'}
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  {modal.postulante ? `C.I. ${modal.postulante.ci}` : 'Registre los datos personales del postulante.'}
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

            <form onSubmit={guardar} className="mt-5 grid gap-4 md:grid-cols-2">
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
              <label className="text-sm md:col-span-2">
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
                  onChange={(evento) => setForm((actual) => ({ ...actual, colegio_procedencia: evento.target.value }))}
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                />
              </label>

              <div className="flex justify-end gap-2 md:col-span-2">
                <button
                  type="button"
                  onClick={cerrarModal}
                  className="rounded-md border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-100"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardando}
                  className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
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
