import { useCallback, useEffect, useState } from 'react';
import Sidebar from '../../components/layout/Sidebar';
import { useAuth } from '../../context/AuthContext';

import {
  getCarrerasAdmin, crearCarrera, actualizarCarrera, desactivarCarrera,
  getGestionesAdmin, crearGestion, actualizarGestion, desactivarGestion,
  getRequisitosAdmin, crearRequisito, actualizarRequisito, desactivarRequisito,
  getRequisitosCarreraAdmin, sincronizarRequisitosCarrera,
  getVigenteCalendario, sincronizarVigente,
} from '../../services/catalogoService';
import { formatearFecha } from '../../utils/fechas';
import { esGestionVigente, formatearFechaCorta } from '../../utils/gestionCalendario';

const tabs = ['Carreras', 'Periodos Académicos', 'Requisitos por Carrera'];
const tiposCarrera = ['SEMESTRAL', 'ANUAL'];

function mensajeBackend(error, porDefecto) {
  const data = error?.response?.data;
  if (data?.mensaje) return data.mensaje;
  if (data?.errors && typeof data.errors === 'object') {
    return Object.values(data.errors).flat().join(' ');
  }
  if (data?.message && /[áéíóúñ¿¡]/i.test(data.message)) return data.message;
  return porDefecto;
}

function Modal({ open, title, onClose, children }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto overscroll-contain bg-black/40 p-3 sm:p-4">
      <div className="w-[95vw] max-w-2xl max-h-[90vh] overflow-y-auto rounded-xl bg-white p-4 shadow-xl sm:p-6">
        <div className="mb-4 flex items-start justify-between gap-3">
          <h3 className="min-w-0 text-lg font-semibold">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="min-h-11 min-w-11 shrink-0 p-2 text-slate-500 hover:text-slate-800"
          >
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export default function Catalogo() {
  const { hasPermiso } = useAuth();
  const puedeGestionar = hasPermiso('gestionar_catalogo');
  const [tab, setTab] = useState('Carreras');

  const [carreraTipo, setCarreraTipo] = useState('SEMESTRAL');
  const [items, setItems] = useState([]);
  const [carrerasCatalogo, setCarrerasCatalogo] = useState([]);
  const [requisitosCatalogo, setRequisitosCatalogo] = useState([]);
  const [carreraSeleccionadaId, setCarreraSeleccionadaId] = useState('');
  const [asignacionCarrera, setAsignacionCarrera] = useState({});
  const [cargandoAsignacion, setCargandoAsignacion] = useState(false);
  const [guardandoAsignacion, setGuardandoAsignacion] = useState(false);

  const [loading, setLoading] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [vigenteCalendario, setVigenteCalendario] = useState(null);
  const [sincronizandoVigente, setSincronizandoVigente] = useState(false);
  const [error, setError] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [modal, setModal] = useState({ open: false, item: null });
  const [form, setForm] = useState({});

  const construirMapaAsignacion = useCallback((listaAsignados) => {
    const mapa = {};
    (Array.isArray(listaAsignados) ? listaAsignados : []).forEach((req, idx) => {
      if (req?.id_requisito) {
        mapa[req.id_requisito] = {
          seleccionado: true,
          obligatorio: req.obligatorio !== false,
          orden: req.orden || idx + 1,
        };
      }
    });
    return mapa;
  }, []);

  const cargarRequisitosDeCarrera = useCallback(
    async (idCarrera) => {
      if (!idCarrera) {
        setAsignacionCarrera({});
        return;
      }
      setCargandoAsignacion(true);
      try {
        const res = await getRequisitosCarreraAdmin(idCarrera);
        setAsignacionCarrera(construirMapaAsignacion(res?.requisitos));
      } catch (e) {
        setError(mensajeBackend(e, 'No se pudieron cargar los requisitos de la carrera seleccionada.'));
      } finally {
        setCargandoAsignacion(false);
      }
    },
    [construirMapaAsignacion]
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      if (tab === 'Carreras') {
        const listaCarreras = await getCarrerasAdmin();
        setItems(listaCarreras);
        setCarrerasCatalogo(listaCarreras);
      } else if (tab === 'Periodos Académicos') {
        const [listaGestiones, infoVigente] = await Promise.all([
          getGestionesAdmin(),
          getVigenteCalendario().catch(() => null),
        ]);
        setItems(listaGestiones);
        setVigenteCalendario(infoVigente);
      } else {
        const [listaCarreras, listaRequisitos] = await Promise.all([
          getCarrerasAdmin(),
          getRequisitosAdmin(),
        ]);
        setCarrerasCatalogo(listaCarreras);
        setRequisitosCatalogo(listaRequisitos);
        setItems(listaRequisitos);

        const idObjetivo =
          carreraSeleccionadaId && listaCarreras.some((c) => c.id_carrera === carreraSeleccionadaId)
            ? carreraSeleccionadaId
            : (listaCarreras[0]?.id_carrera ?? '');
        if (idObjetivo !== carreraSeleccionadaId) {
          setCarreraSeleccionadaId(idObjetivo);
        }
        if (idObjetivo) {
          const res = await getRequisitosCarreraAdmin(idObjetivo);
          setAsignacionCarrera(construirMapaAsignacion(res?.requisitos));
        } else {
          setAsignacionCarrera({});
        }
      }
    } catch (e) {
      if (import.meta.env.DEV) {
        console.error('[Catalogo] Error al cargar', { tab, status: e.response?.status });
      }
      setError(mensajeBackend(e, 'Error al cargar el catálogo.'));
    } finally {
      setLoading(false);
    }
  }, [tab, carreraSeleccionadaId, construirMapaAsignacion]);

  useEffect(() => {
    load();
  }, [load]);

  const requisitosActivos = requisitosCatalogo.filter((req) => req.activo !== false);

  const openNew = () => {
    setError('');
    setMensaje('');
    setForm(
      tab === 'Carreras'
        ? { nombre: '', codigo: '', plan: '', tipo: carreraTipo, descripcion: '', activo: true }
        : tab === 'Periodos Académicos'
          ? { nombre: '', tipo: 'SEMESTRAL', fecha_inicio: '', fecha_fin: '', activa: true, es_vigente_manual: false }
          : { nombre: '', descripcion: '', obligatorio: true, activo: true }
    );
    setModal({ open: true, item: null });
  };

  const openEdit = (item) => {
    setError('');
    setMensaje('');
    if (tab === 'Carreras') {
      setForm({ ...item, plan: item.plan ?? '', tipo: item.tipo || 'SEMESTRAL' });
    } else if (tab === 'Periodos Académicos') {
      setForm({
        ...item,
        tipo: item.tipo || 'SEMESTRAL',
        fecha_inicio: item.fecha_inicio ? String(item.fecha_inicio).slice(0, 10) : '',
        fecha_fin: item.fecha_fin ? String(item.fecha_fin).slice(0, 10) : '',
        es_vigente_manual: Boolean(item.es_vigente_manual),
      });
    } else {
      setForm({ ...item });
    }
    setModal({ open: true, item });
  };

  const close = () => {
    setError('');
    setModal({ open: false, item: null });
  };

  const cambiarCarreraAsignacion = (idCarrera) => {
    setCarreraSeleccionadaId(idCarrera);
    setError('');
    setMensaje('');
    void cargarRequisitosDeCarrera(idCarrera);
  };

  const alternarRequisitoEnCarrera = (req, seleccionado) => {
    setAsignacionCarrera((actual) => {
      if (!seleccionado) {
        const copia = { ...actual };
        delete copia[req.id_requisito];
        return copia;
      }
      const maxOrden = Object.values(actual).reduce((acc, item) => Math.max(acc, item?.orden || 0), 0);
      return {
        ...actual,
        [req.id_requisito]: {
          seleccionado: true,
          obligatorio: req.obligatorio !== false,
          orden: maxOrden + 1,
        },
      };
    });
  };

  const alternarObligatorioEnCarrera = (idRequisito, obligatorio) => {
    setAsignacionCarrera((actual) => {
      const existente = actual[idRequisito];
      if (!existente?.seleccionado) return actual;
      return {
        ...actual,
        [idRequisito]: {
          ...existente,
          obligatorio,
        },
      };
    });
  };

  const guardarAsignacionCarrera = async () => {
    if (!carreraSeleccionadaId) return;
    setError('');
    setMensaje('');
    setGuardandoAsignacion(true);

    try {
      const listaParaEnviar = requisitosActivos
        .filter((req) => asignacionCarrera[req.id_requisito]?.seleccionado)
        .sort(
          (a, b) =>
            (asignacionCarrera[a.id_requisito]?.orden || 999) -
            (asignacionCarrera[b.id_requisito]?.orden || 999)
        )
        .map((req, indice) => ({
          id_requisito: req.id_requisito,
          obligatorio: asignacionCarrera[req.id_requisito]?.obligatorio !== false,
          orden: indice + 1,
        }));

      const res = await sincronizarRequisitosCarrera(carreraSeleccionadaId, listaParaEnviar);
      setAsignacionCarrera(construirMapaAsignacion(res?.requisitos));
      setMensaje(res?.mensaje || 'Requisitos de la carrera actualizados correctamente.');
      const listaCarreras = await getCarrerasAdmin();
      setCarrerasCatalogo(listaCarreras);
    } catch (e) {
      setError(mensajeBackend(e, 'No se pudieron guardar los requisitos de la carrera.'));
    } finally {
      setGuardandoAsignacion(false);
    }
  };

  const save = async (e) => {
    e.preventDefault();
    setError('');
    setMensaje('');

    const id = modal.item && (modal.item.id_carrera || modal.item.id_gestion || modal.item.id_requisito);
    let payload = form;

    if (tab === 'Periodos Académicos') {
      payload = {
        ...form,
        nombre: (form.nombre || '').trim(),
        tipo: form.tipo || 'SEMESTRAL',
        fecha_inicio: form.fecha_inicio || null,
        fecha_fin: form.fecha_fin || null,
        es_vigente_manual: Boolean(form.es_vigente_manual),
      };
    } else if (tab === 'Carreras') {
      payload = {
        ...form,
        codigo: (form.codigo || '').trim(),
        plan: (form.plan || '').trim(),
      };
    }

    setGuardando(true);
    try {
      let respuesta;
      if (tab === 'Carreras') respuesta = modal.item ? await actualizarCarrera(id, payload) : await crearCarrera(payload);
      else if (tab === 'Periodos Académicos') respuesta = modal.item ? await actualizarGestion(id, payload) : await crearGestion(payload);
      else respuesta = modal.item ? await actualizarRequisito(id, payload) : await crearRequisito(payload);
      close();
      setMensaje(respuesta?.mensaje || 'Registro guardado correctamente.');
      await load();
    } catch (e) {
      setError(mensajeBackend(e, 'Error al guardar.'));
    } finally {
      setGuardando(false);
    }
  };

  const deactivate = async (item) => {
    if (!confirm('¿Desea desactivar este registro?')) return;
    const id = item.id_carrera || item.id_gestion || item.id_requisito;
    try {
      if (tab === 'Carreras') await desactivarCarrera(id);
      else if (tab === 'Periodos Académicos') await desactivarGestion(id);
      else await desactivarRequisito(id);
      load();
    } catch (e) {
      setError(mensajeBackend(e, 'Error al desactivar.'));
    }
  };

  const handleSincronizarVigente = async () => {
    setError('');
    setMensaje('');
    setSincronizandoVigente(true);
    try {
      const res = await sincronizarVigente();
      setMensaje(res?.mensaje || 'Sincronización de gestión vigente completada.');
      await load();
    } catch (e) {
      setError(mensajeBackend(e, 'No se pudo sincronizar la gestión vigente.'));
    } finally {
      setSincronizandoVigente(false);
    }
  };

  const isActive = (it) => it.activo ?? it.activa;
  const itemsVisibles = tab === 'Carreras' ? items.filter((it) => it.tipo === carreraTipo) : items;
  const carreraSeleccionadaObj = carrerasCatalogo.find((c) => c.id_carrera === carreraSeleccionadaId);
  const totalMarcadosCarrera = requisitosActivos.filter(
    (req) => asignacionCarrera[req.id_requisito]?.seleccionado
  ).length;

  return (
    <div className="flex w-full min-w-0 flex-1 bg-slate-100">
      <Sidebar />
      <main className="w-full min-w-0 flex-1 p-4 md:p-8">
        <div className="mx-auto w-full max-w-7xl space-y-6">
          <div className="rounded-xl bg-white p-4 shadow-sm sm:p-6">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="text-2xl font-bold text-slate-800">Catálogo Académico</h1>
              <p className="mt-1 text-xs text-slate-500">
                Configuración oficial para el <strong>Trámite Oficial de Ingreso Libre</strong>.
              </p>
            </div>
            {puedeGestionar && (
              <button
                onClick={openNew}
                className="min-h-11 w-full rounded-md bg-blue-600 px-4 py-2 text-white hover:bg-blue-700 sm:w-auto"
              >
                {tab === 'Requisitos por Carrera' ? '+ Nuevo requisito' : 'Nuevo'}
              </button>
            )}
          </div>

          <div className="mb-4 flex gap-2 overflow-x-auto border-b">
            {tabs.map((t) => (
              <button
                key={t}
                onClick={() => {
                  setError('');
                  setMensaje('');
                  setTab(t);
                }}
                className={`min-h-11 shrink-0 whitespace-nowrap px-4 py-2 -mb-px ${tab === t ? 'border-b-2 border-blue-600 text-blue-600 font-medium' : 'text-slate-600'}`}
              >
                {t}
              </button>
            ))}
          </div>

          {tab === 'Carreras' && (
            <div className="mb-4 flex flex-wrap gap-2">
              {tiposCarrera.map((tipo) => (
                <button
                  key={tipo}
                  onClick={() => setCarreraTipo(tipo)}
                  className={`px-3 py-1.5 rounded-full text-sm ${carreraTipo === tipo ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600'}`}
                >
                  {tipo === 'SEMESTRAL' ? 'Semestralizadas' : 'Anualizadas'}
                </button>
              ))}
            </div>
          )}

          {tab === 'Periodos Académicos' && (
            <div
              className={`mb-4 flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between ${
                vigenteCalendario?.tiene_vigente
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
                  : 'border-amber-300 bg-amber-50 text-amber-950'
              }`}
            >
              <div className="min-w-0 text-sm">
                {vigenteCalendario?.tiene_vigente && vigenteCalendario?.gestion_vigente ? (
                  <>
                    <p className="font-semibold">
                      Gestión vigente:{' '}
                      <span translate="no" className="notranslate">
                        {vigenteCalendario.gestion_vigente.nombre}
                      </span>{' '}
                      ({formatearFechaCorta(vigenteCalendario.gestion_vigente.fecha_inicio)} –{' '}
                      {formatearFechaCorta(vigenteCalendario.gestion_vigente.fecha_fin)})
                    </p>
                    {Array.isArray(vigenteCalendario.gestiones_vigentes) &&
                      vigenteCalendario.gestiones_vigentes.length > 1 && (
                        <p className="mt-0.5 text-xs opacity-85">
                          Vigentes activas:{' '}
                          <span translate="no" className="notranslate">{vigenteCalendario.etiqueta}</span>
                        </p>
                      )}
                  </>
                ) : (
                  <p className="font-semibold">
                    Sin gestión vigente para la fecha actual. Configure fechas o marque vigencia manual (override).
                  </p>
                )}
              </div>
              {puedeGestionar && (
                <button
                  type="button"
                  disabled={sincronizandoVigente}
                  onClick={handleSincronizarVigente}
                  className="min-h-10 shrink-0 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                >
                  {sincronizandoVigente ? 'Sincronizando…' : 'Sincronizar gestión vigente'}
                </button>
              )}
            </div>
          )}

          {!modal.open && error && (
            <div className="mb-4 text-sm text-red-700 bg-red-50 border border-red-200 p-3 rounded">
              {error}
            </div>
          )}
          {mensaje && (
            <div className="mb-4 text-sm text-green-700 bg-green-50 border border-green-200 p-3 rounded">
              {mensaje}
            </div>
          )}

          {loading ? (
            <p>Cargando...</p>
          ) : tab === 'Requisitos por Carrera' ? (
            <div className="space-y-6">
              <section className="rounded-xl border border-slate-200 bg-slate-50 p-4 sm:p-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                  <div className="min-w-0 flex-1">
                    <h2 className="text-lg font-bold text-slate-800">
                      Asignar requisitos por carrera
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-600">
                      Selecciona una carrera y marca los requisitos documentales exigidos en el portal web y en Ventanilla de Registro y Admisiones (sin incluir folder amarillo ni matrícula).
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-blue-100 px-3 py-1 text-xs font-semibold text-blue-800">
                    {totalMarcadosCarrera} requisitos asignados
                  </span>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3 md:items-end">
                  <label className="text-sm md:col-span-2">
                    <span className="mb-1 block font-medium text-slate-700">Carrera</span>
                    <select
                      className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                      value={carreraSeleccionadaId}
                      onChange={(e) => cambiarCarreraAsignacion(e.target.value)}
                    >
                      {carrerasCatalogo.map((c) => (
                        <option key={c.id_carrera} value={c.id_carrera}>
                          {c.codigo && c.plan ? `${c.codigo}-${c.plan} · ${c.nombre}` : c.nombre} ({c.tipo === 'ANUAL' ? 'Anualizada' : 'Semestralizada'})
                        </option>
                      ))}
                    </select>
                  </label>

                  {puedeGestionar && (
                    <button
                      type="button"
                      disabled={!carreraSeleccionadaId || guardandoAsignacion || cargandoAsignacion}
                      onClick={guardarAsignacionCarrera}
                      className="min-h-10 rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                    >
                      {guardandoAsignacion ? 'Guardando...' : 'Guardar requisitos de la carrera'}
                    </button>
                  )}
                </div>

                {carreraSeleccionadaObj && (
                  <p className="mt-2 text-xs text-slate-500">
                    Configurando:{' '}
                    <span translate="no" className="notranslate font-semibold text-slate-700">
                      {carreraSeleccionadaObj.codigo}-{carreraSeleccionadaObj.plan}
                    </span>{' '}
                    · {carreraSeleccionadaObj.nombre}
                  </p>
                )}

                {cargandoAsignacion ? (
                  <p className="mt-4 text-sm text-slate-500">Cargando requisitos asignados…</p>
                ) : requisitosActivos.length === 0 ? (
                  <p className="mt-4 rounded border border-slate-200 bg-white p-3 text-sm text-slate-500">
                    No hay requisitos activos en el catálogo maestro.
                  </p>
                ) : (
                  <div className="mt-4 grid grid-cols-1 gap-2 md:grid-cols-2">
                    {requisitosActivos.map((req) => {
                      const estado = asignacionCarrera[req.id_requisito];
                      const marcado = Boolean(estado?.seleccionado);
                      const esObligatorio = estado ? Boolean(estado.obligatorio) : Boolean(req.obligatorio);

                      return (
                        <div
                          key={req.id_requisito}
                          className={`flex flex-wrap items-start justify-between gap-3 rounded-lg border p-3 transition ${
                            marcado
                              ? 'border-blue-300 bg-white shadow-2xs'
                              : 'border-slate-200 bg-white/70 opacity-85'
                          }`}
                        >
                          <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-2.5 text-sm">
                            <input
                              type="checkbox"
                              className="mt-1"
                              disabled={!puedeGestionar}
                              checked={marcado}
                              onChange={(e) => alternarRequisitoEnCarrera(req, e.target.checked)}
                            />
                            <span className="min-w-0">
                              <span className="block font-medium text-slate-800">{req.nombre}</span>
                              {req.descripcion && (
                                <span className="mt-0.5 block text-xs text-slate-500">{req.descripcion}</span>
                              )}
                            </span>
                          </label>

                          {marcado && (
                            <label className="flex shrink-0 cursor-pointer items-center gap-1.5 rounded bg-slate-100 px-2 py-1 text-xs font-medium text-slate-700">
                              <input
                                type="checkbox"
                                disabled={!puedeGestionar}
                                checked={esObligatorio}
                                onChange={(e) => alternarObligatorioEnCarrera(req.id_requisito, e.target.checked)}
                              />
                              Obligatorio
                            </label>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              <section>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-bold text-slate-800">Catálogo Maestro de Requisitos</h2>
                    <p className="text-xs text-slate-500">
                      Documentos base disponibles para vincular a cualquier carrera de la FICH.
                    </p>
                  </div>
                </div>
                <div className="space-y-3 md:hidden">
                  {!itemsVisibles.length ? (
                    <p className="rounded-lg border border-slate-200 p-4 text-center text-sm text-slate-500">
                      No hay requisitos registrados.
                    </p>
                  ) : (
                    itemsVisibles.map((it) => (
                      <article
                        key={it.id_requisito}
                        className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-sm shadow-xs"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-200 pb-2">
                          <p className="min-w-0 flex-1 break-words font-semibold text-slate-800">
                            {it.nombre}
                          </p>
                          <span
                            className={`shrink-0 rounded px-2 py-0.5 text-xs font-medium ${
                              isActive(it) ? 'bg-green-100 text-green-700' : 'bg-slate-200 text-slate-600'
                            }`}
                          >
                            {isActive(it) ? 'Activo' : 'Inactivo'}
                          </span>
                        </div>
                        <dl className="mt-2 space-y-1.5 text-xs">
                          <div>
                            <dt className="font-semibold uppercase tracking-wide text-slate-500">Descripción</dt>
                            <dd className="break-words text-slate-600">{it.descripcion || '—'}</dd>
                          </div>
                          <div>
                            <dt className="font-semibold uppercase tracking-wide text-slate-500">Obligatorio por defecto</dt>
                            <dd className="font-medium text-slate-800">{it.obligatorio ? 'Sí' : 'No'}</dd>
                          </div>
                        </dl>
                        {puedeGestionar && (
                          <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-200 pt-2.5">
                            <button
                              type="button"
                              onClick={() => openEdit(it)}
                              className="min-h-10 w-full rounded-md border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                            >
                              Editar
                            </button>
                            {isActive(it) && (
                              <button
                                type="button"
                                onClick={() => deactivate(it)}
                                className="min-h-10 w-full rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
                              >
                                Desactivar
                              </button>
                            )}
                          </div>
                        )}
                      </article>
                    ))
                  )}
                </div>

                <div className="hidden w-full overflow-x-auto rounded-xl md:block">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left border-b bg-slate-50">
                        <th className="p-3">Nombre</th>
                        <th className="p-3">Descripción</th>
                        <th className="whitespace-nowrap p-3">Obligatorio por defecto</th>
                        <th className="whitespace-nowrap p-3">Estado</th>
                        <th className="whitespace-nowrap p-3">Acciones</th>
                      </tr>
                    </thead>
                    <tbody>
                      {itemsVisibles.map((it) => (
                        <tr key={it.id_requisito} className="border-b">
                          <td className="break-words p-3 font-medium text-slate-800">{it.nombre}</td>
                          <td className="break-words p-3 text-slate-600">{it.descripcion || '—'}</td>
                          <td className="whitespace-nowrap p-3">{it.obligatorio ? 'Sí' : 'No'}</td>
                          <td className="whitespace-nowrap p-3">
                            <span
                              className={`px-2 py-1 rounded text-xs ${isActive(it) ? 'bg-green-100 text-green-700' : 'bg-slate-200 text-slate-600'}`}
                            >
                              {isActive(it) ? 'Activo' : 'Inactivo'}
                            </span>
                          </td>
                          <td className="whitespace-nowrap p-3">
                            <div className="flex flex-wrap gap-2">
                              {puedeGestionar && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => openEdit(it)}
                                    className="inline-flex min-h-10 items-center px-2 text-blue-600 hover:underline"
                                  >
                                    Editar
                                  </button>
                                  {isActive(it) && (
                                    <button
                                      type="button"
                                      onClick={() => deactivate(it)}
                                      className="inline-flex min-h-10 items-center px-2 text-red-600 hover:underline"
                                    >
                                      Desactivar
                                    </button>
                                  )}
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                      {!itemsVisibles.length && (
                        <tr>
                          <td className="p-4 text-slate-500" colSpan={5}>
                            No hay requisitos registrados.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          ) : (
            <>
              <div className="space-y-3 md:hidden">
                {!itemsVisibles.length ? (
                  <p className="rounded-lg border border-slate-200 p-4 text-center text-sm text-slate-500">
                    No hay registros.
                  </p>
                ) : (
                  itemsVisibles.map((it) => (
                    <article
                      key={it.id_carrera || it.id_gestion}
                      className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-sm shadow-xs"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-200 pb-2">
                        <div className="min-w-0 flex-1">
                          {tab === 'Periodos Académicos' ? (
                            <span translate="no" className="notranslate font-semibold text-slate-800">{it.nombre}</span>
                          ) : (
                            <span className="break-words font-semibold text-slate-800">{it.nombre}</span>
                          )}
                        </div>
                        <span
                          className={`shrink-0 rounded px-2 py-0.5 text-xs font-medium ${
                            isActive(it) ? 'bg-green-100 text-green-700' : 'bg-slate-200 text-slate-600'
                          }`}
                        >
                          {isActive(it) ? 'Activo' : 'Inactivo'}
                        </span>
                      </div>

                      <dl className="mt-2 grid grid-cols-2 gap-2 text-xs">
                        {tab === 'Carreras' && (
                          <>
                            <div>
                              <dt className="font-semibold uppercase tracking-wide text-slate-500">Código</dt>
                              <dd translate="no" className="notranslate font-mono text-slate-800">{it.codigo}</dd>
                            </div>
                            <div>
                              <dt className="font-semibold uppercase tracking-wide text-slate-500">Plan</dt>
                              <dd translate="no" className="notranslate font-mono text-slate-800">{it.plan || '—'}</dd>
                            </div>
                          </>
                        )}
                        {tab === 'Periodos Académicos' && (
                          <>
                            <div className="col-span-2">
                              <dt className="font-semibold uppercase tracking-wide text-slate-500">Régimen / Modalidad</dt>
                              <dd className="mt-0.5">
                                <span
                                  className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                    String(it.tipo || 'SEMESTRAL').toUpperCase() === 'ANUAL'
                                      ? 'bg-purple-100 text-purple-800 dark:bg-purple-900/50 dark:text-purple-200'
                                      : 'bg-sky-100 text-sky-800 dark:bg-sky-900/50 dark:text-sky-200'
                                  }`}
                                >
                                  {String(it.tipo || 'SEMESTRAL').toUpperCase() === 'ANUAL'
                                    ? 'Anualizada'
                                    : 'Semestralizada'}
                                </span>
                              </dd>
                            </div>
                            <div>
                              <dt className="font-semibold uppercase tracking-wide text-slate-500">Inicio</dt>
                              <dd translate="no" className="notranslate text-slate-700">{formatearFecha(it.fecha_inicio)}</dd>
                            </div>
                            <div>
                              <dt className="font-semibold uppercase tracking-wide text-slate-500">Fin</dt>
                              <dd translate="no" className="notranslate text-slate-700">{formatearFecha(it.fecha_fin)}</dd>
                            </div>
                            <div>
                              <dt className="font-semibold uppercase tracking-wide text-slate-500">Override manual</dt>
                              <dd className="text-slate-700">{it.es_vigente_manual ? 'Sí (Manual)' : 'No'}</dd>
                            </div>
                            <div>
                              <dt className="font-semibold uppercase tracking-wide text-slate-500">Vigencia</dt>
                              <dd>
                                <span
                                  className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${
                                    esGestionVigente(it)
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : 'bg-slate-200 text-slate-600'
                                  }`}
                                >
                                  {esGestionVigente(it) ? 'Vigente' : 'No vigente'}
                                </span>
                              </dd>
                            </div>
                          </>
                        )}
                      </dl>

                      {puedeGestionar && (
                        <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-200 pt-2.5">
                          <button
                            type="button"
                            onClick={() => openEdit(it)}
                            className="min-h-10 w-full rounded-md border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                          >
                            Editar
                          </button>
                          {isActive(it) && (
                            <button
                              type="button"
                              onClick={() => deactivate(it)}
                              className="min-h-10 w-full rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
                            >
                              Desactivar
                            </button>
                          )}
                        </div>
                      )}
                    </article>
                  ))
                )}
              </div>

              <div className="hidden w-full overflow-x-auto rounded-xl md:block">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left border-b bg-slate-50">
                      <th className="p-3">Nombre</th>
                      {tab === 'Carreras' && <th className="whitespace-nowrap p-3">Código</th>}
                      {tab === 'Carreras' && <th className="whitespace-nowrap p-3">Plan</th>}
                      {tab === 'Periodos Académicos' && (
                        <>
                          <th className="whitespace-nowrap p-3">Régimen / Modalidad</th>
                          <th className="whitespace-nowrap p-3">Inicio</th>
                          <th className="whitespace-nowrap p-3">Fin</th>
                          <th className="whitespace-nowrap p-3">Override manual</th>
                          <th className="whitespace-nowrap p-3">Vigencia</th>
                        </>
                      )}
                      <th className="whitespace-nowrap p-3">Estado</th>
                      <th className="whitespace-nowrap p-3">Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {itemsVisibles.map((it) => (
                      <tr key={it.id_carrera || it.id_gestion} className="border-b">
                        <td className="break-words p-3">
                          {tab === 'Periodos Académicos' ? (
                            <span translate="no" className="notranslate font-semibold">{it.nombre}</span>
                          ) : (
                            it.nombre
                          )}
                        </td>
                        {tab === 'Carreras' && (
                          <td className="whitespace-nowrap p-3">
                            <span translate="no" className="notranslate">{it.codigo}</span>
                          </td>
                        )}
                        {tab === 'Carreras' && (
                          <td className="whitespace-nowrap p-3">
                            <span translate="no" className="notranslate">{it.plan || '—'}</span>
                          </td>
                        )}
                        {tab === 'Periodos Académicos' && (
                          <>
                            <td className="whitespace-nowrap p-3">
                              <span
                                className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                  String(it.tipo || 'SEMESTRAL').toUpperCase() === 'ANUAL'
                                    ? 'bg-purple-100 text-purple-800 dark:bg-purple-900/50 dark:text-purple-200'
                                    : 'bg-sky-100 text-sky-800 dark:bg-sky-900/50 dark:text-sky-200'
                                }`}
                              >
                                {String(it.tipo || 'SEMESTRAL').toUpperCase() === 'ANUAL'
                                  ? 'Anualizada'
                                  : 'Semestralizada'}
                              </span>
                            </td>
                            <td translate="no" className="notranslate whitespace-nowrap p-3">{formatearFecha(it.fecha_inicio)}</td>
                            <td translate="no" className="notranslate whitespace-nowrap p-3">{formatearFecha(it.fecha_fin)}</td>
                            <td className="whitespace-nowrap p-3">
                              {it.es_vigente_manual ? (
                                <span className="inline-flex rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                                  Sí (Manual)
                                </span>
                              ) : (
                                <span className="text-xs text-slate-500">No</span>
                              )}
                            </td>
                            <td className="whitespace-nowrap p-3">
                              <span
                                className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                  esGestionVigente(it)
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-slate-200 text-slate-600'
                                }`}
                              >
                                {esGestionVigente(it) ? 'Vigente' : 'No vigente'}
                              </span>
                            </td>
                          </>
                        )}
                        <td className="whitespace-nowrap p-3">
                          <span
                            className={`px-2 py-1 rounded text-xs ${isActive(it) ? 'bg-green-100 text-green-700' : 'bg-slate-200 text-slate-600'}`}
                          >
                            {isActive(it) ? 'Activo' : 'Inactivo'}
                          </span>
                        </td>
                        <td className="whitespace-nowrap p-3">
                          <div className="flex flex-wrap gap-2">
                            {puedeGestionar && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => openEdit(it)}
                                  className="inline-flex min-h-10 items-center px-2 text-blue-600 hover:underline"
                                >
                                  Editar
                                </button>
                                {isActive(it) && (
                                  <button
                                    type="button"
                                    onClick={() => deactivate(it)}
                                    className="inline-flex min-h-10 items-center px-2 text-red-600 hover:underline"
                                  >
                                    Desactivar
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                    {!itemsVisibles.length && (
                      <tr>
                        <td className="p-4 text-slate-500" colSpan={tab === 'Carreras' ? 5 : 8}>
                          No hay registros.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>

        <Modal
          open={modal.open}
          title={`${modal.item ? 'Editar' : 'Nuevo'} - ${tab === 'Requisitos por Carrera' ? 'Requisito' : tab}`}
          onClose={close}
        >
          <form onSubmit={save} className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {error && (
              <div className="rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700 md:col-span-2">
                {error}
              </div>
            )}

            <div className={tab === 'Carreras' || tab === 'Requisitos por Carrera' ? 'md:col-span-2' : ''}>
              <label className="block text-sm mb-1">
                {tab === 'Periodos Académicos'
                  ? 'Periodo Académico / Código'
                  : tab === 'Carreras'
                    ? 'Nombre de la Carrera'
                    : 'Nombre del Requisito'}
              </label>
              <input
                className="w-full border rounded px-3 py-2"
                value={form.nombre || ''}
                onChange={(e) => setForm({ ...form, nombre: e.target.value })}
                placeholder={
                  tab === 'Periodos Académicos'
                    ? 'Ej. 1/2027, 2/2027 o 2027'
                    : tab === 'Carreras'
                      ? 'Ej. Ingeniería Informática'
                      : 'Ej. Fotocopia de Cédula de Identidad (C.I.)'
                }
                required
              />
            </div>

            {tab === 'Carreras' && (
              <>
                <div>
                  <label className="block text-sm mb-1">Código</label>
                  <input
                    className="w-full border rounded px-3 py-2"
                    value={form.codigo || ''}
                    onChange={(e) => setForm({ ...form, codigo: e.target.value })}
                    placeholder="Ej. 187"
                    maxLength={20}
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm mb-1">Plan</label>
                  <input
                    className="w-full border rounded px-3 py-2"
                    value={form.plan || ''}
                    onChange={(e) => setForm({ ...form, plan: e.target.value })}
                    placeholder="Ej. 6"
                    maxLength={20}
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm mb-1">Tipo</label>
                  <select
                    className="w-full border rounded px-3 py-2"
                    value={form.tipo || 'SEMESTRAL'}
                    onChange={(e) => setForm({ ...form, tipo: e.target.value })}
                    required
                  >
                    {tiposCarrera.map((tipo) => (
                      <option key={tipo} value={tipo}>
                        {tipo === 'SEMESTRAL' ? 'Semestralizada' : 'Anualizada'}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}

            {tab === 'Periodos Académicos' && (
              <>
                <div>
                  <label className="block text-sm mb-1">Tipo de Régimen / Modalidad *</label>
                  <select
                    className="w-full border rounded px-3 py-2"
                    value={form.tipo || 'SEMESTRAL'}
                    onChange={(e) => setForm({ ...form, tipo: e.target.value })}
                    required
                  >
                    <option value="SEMESTRAL">Semestralizada (2 periodos/año: ej. 1/2027, 2/2027)</option>
                    <option value="ANUAL">Anualizada (1 periodo/año: ej. 1/2027 o 2027)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm mb-1">Fecha inicio</label>
                  <input
                    type="date"
                    className="w-full border rounded px-3 py-2"
                    value={form.fecha_inicio || ''}
                    onChange={(e) => setForm({ ...form, fecha_inicio: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-sm mb-1">Fecha fin</label>
                  <input
                    type="date"
                    className="w-full border rounded px-3 py-2"
                    value={form.fecha_fin || ''}
                    onChange={(e) => setForm({ ...form, fecha_fin: e.target.value })}
                  />
                </div>
                <label className="flex items-center gap-2 text-sm md:col-span-2">
                  <input
                    type="checkbox"
                    checked={!!form.es_vigente_manual}
                    onChange={(e) => setForm({ ...form, es_vigente_manual: e.target.checked })}
                  />{' '}
                  Marcar como vigente manual (override)
                </label>
                <p className="text-xs text-slate-500 md:col-span-2">
                  Puedes mantener 1 periodo Semestralizado y 1 periodo Anualizado activos al mismo tiempo; al activar uno, solo se desactiva el periodo anterior de su mismo régimen.
                </p>
              </>
            )}

            {(tab === 'Carreras' || tab === 'Requisitos por Carrera') && (
              <div className="md:col-span-2">
                <label className="block text-sm mb-1">Descripción</label>
                <textarea
                  className="w-full border rounded px-3 py-2"
                  value={form.descripcion || ''}
                  onChange={(e) => setForm({ ...form, descripcion: e.target.value })}
                />
              </div>
            )}

            {tab === 'Requisitos por Carrera' && (
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={!!form.obligatorio}
                  onChange={(e) => setForm({ ...form, obligatorio: e.target.checked })}
                />{' '}
                Obligatorio por defecto
              </label>
            )}

            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={!!(form.activo ?? form.activa ?? true)}
                onChange={(e) =>
                  setForm({
                    ...form,
                    ...(tab === 'Periodos Académicos' ? { activa: e.target.checked } : { activo: e.target.checked }),
                  })
                }
              />{' '}
              Activo
            </label>

            <div className="flex flex-col gap-2 pt-2 sm:flex-row sm:justify-end md:col-span-2">
              <button
                type="button"
                onClick={close}
                className="w-full min-h-11 px-4 py-2 border-2 border-slate-300 rounded font-medium text-slate-700 hover:bg-slate-50 sm:w-auto"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={guardando}
                className="w-full min-h-11 px-4 py-2 bg-blue-600 text-white rounded disabled:opacity-60 sm:w-auto"
              >
                {guardando ? 'Guardando...' : 'Guardar'}
              </button>
            </div>
          </form>
        </Modal>
        </div>
      </main>
    </div>
  );
}
