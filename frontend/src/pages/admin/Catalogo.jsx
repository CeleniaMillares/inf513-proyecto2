import { useCallback, useEffect, useState } from 'react';
import Sidebar from '../../components/layout/Sidebar';
import { useAuth } from '../../context/AuthContext';

import {
  getCarrerasAdmin, crearCarrera, actualizarCarrera, desactivarCarrera,
  getGestionesAdmin, crearGestion, actualizarGestion, desactivarGestion,
  getTiposTramiteAdmin, crearTipoTramite, actualizarTipoTramite, desactivarTipoTramite,
  getRequisitosAdmin, crearRequisito, actualizarRequisito, desactivarRequisito,
} from '../../services/catalogoService';
import { formatearFecha } from '../../utils/fechas';

const tabs = ['Carreras', 'Periodos Académicos', 'Tipos de Trámite', 'Requisitos'];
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
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto overscroll-contain bg-black/40 p-4">
      <div className="my-auto w-full max-w-lg rounded-xl bg-white p-4 shadow-xl sm:p-6">
        <div className="mb-4 flex items-start justify-between gap-3">
          <h3 className="min-w-0 text-lg font-semibold">{title}</h3>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="min-h-11 min-w-11 shrink-0 p-2 text-slate-500 hover:text-slate-800">✕</button>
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
  const [loading, setLoading] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [modal, setModal] = useState({ open: false, item: null });
  const [form, setForm] = useState({});

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      if (tab === 'Carreras') setItems(await getCarrerasAdmin());
      else if (tab === 'Periodos Académicos') setItems(await getGestionesAdmin());
      else if (tab === 'Tipos de Trámite') setItems(await getTiposTramiteAdmin());
      else setItems(await getRequisitosAdmin());
    } catch (e) {
      console.error('[Catalogo] Error al cargar', { tab, status: e.response?.status, data: e.response?.data });
      setError(mensajeBackend(e, 'Error al cargar el catálogo.'));
    }
    finally { setLoading(false); }
  }, [tab]);

  useEffect(() => { load(); }, [load]);

  const openNew = () => { setForm(tab === 'Carreras' ? { nombre: '', codigo: '', tipo: carreraTipo, descripcion: '', cupo_maximo: '', activo: true } : tab === 'Periodos Académicos' ? { nombre: '', fecha_inicio: '', fecha_fin: '', activa: true } : tab === 'Tipos de Trámite' ? { nombre: '', descripcion: '', activo: true } : { nombre: '', descripcion: '', obligatorio: true, activo: true }); setModal({ open: true, item: null }); };

  const openEdit = (item) => { setForm(tab === 'Carreras' ? { ...item, tipo: item.tipo || 'SEMESTRAL' } : { ...item }); setModal({ open: true, item }); };
  const close = () => setModal({ open: false, item: null });

  const save = async (e) => {
    e.preventDefault();
    setError('');
    setMensaje('');

    const id = modal.item && (modal.item.id_carrera || modal.item.id_gestion || modal.item.id_tipo_tramite || modal.item.id_requisito);
    const url = tab === 'Carreras'
      ? (modal.item ? `/carreras/${id}` : '/carreras')
      : tab === 'Periodos Académicos'
        ? (modal.item ? `/gestiones/${id}` : '/gestiones')
        : tab === 'Tipos de Trámite'
          ? (modal.item ? `/tipos-tramite/${id}` : '/tipos-tramite')
          : (modal.item ? `/requisitos/${id}` : '/requisitos');

    let payload = tab === 'Tipos de Trámite' && Array.isArray(form.requisitos)
      ? { ...form, requisitos: form.requisitos.map((r) => r.id_requisito || r) }
      : form;

    if (tab === 'Carreras') {
      payload = {
        ...form,
        cupo_maximo: form.cupo_maximo === '' || form.cupo_maximo === null
          ? null
          : Number(form.cupo_maximo),
      };
    }

    console.log('[Catalogo] Guardando', {
      tab,
      url: `http://127.0.0.1:8001/api${url}`,
      metodo: modal.item ? 'PUT' : 'POST',
      payload,
      tokenEnviado: Boolean(localStorage.getItem('token')),
    });

    setGuardando(true);
    try {
      let respuesta;
      if (tab === 'Carreras') respuesta = modal.item ? await actualizarCarrera(id, payload) : await crearCarrera(payload);
      else if (tab === 'Periodos Académicos') respuesta = modal.item ? await actualizarGestion(id, payload) : await crearGestion(payload);
      else if (tab === 'Tipos de Trámite') respuesta = modal.item ? await actualizarTipoTramite(id, payload) : await crearTipoTramite(payload);
      else respuesta = modal.item ? await actualizarRequisito(id, payload) : await crearRequisito(payload);
      close();
      setMensaje(respuesta?.mensaje || 'Registro guardado correctamente.');
      await load();
    } catch (e) {
      console.error('[Catalogo] Error al guardar', {
        url: `http://127.0.0.1:8001/api${url}`,
        status: e.response?.status,
        data: e.response?.data,
        message: e.message,
      });
      setError(mensajeBackend(e, 'Error al guardar.'));
    } finally {
      setGuardando(false);
    }
  };

  const deactivate = async (item) => {
    if (!confirm('¿Desea desactivar este registro?')) return;
    const id = item.id_carrera || item.id_gestion || item.id_tipo_tramite || item.id_requisito;
    try {
      if (tab === 'Carreras') await desactivarCarrera(id);
      else if (tab === 'Periodos Académicos') await desactivarGestion(id);
      else if (tab === 'Tipos de Trámite') await desactivarTipoTramite(id);
      else await desactivarRequisito(id);
      load();
    } catch (e) {
      console.error('[Catalogo] Error al desactivar', { status: e.response?.status, data: e.response?.data });
      setError(mensajeBackend(e, 'Error al desactivar.'));
    }
  };

  const isActive = (it) => it.activo ?? it.activa;
  const itemsVisibles = tab === 'Carreras' ? items.filter((it) => it.tipo === carreraTipo) : items;

  return (
    <div className="flex-1 bg-slate-100 flex">
      <Sidebar />
      <main className="min-w-0 flex-1 p-4 md:p-8">
        <div className="bg-white rounded-xl shadow-sm p-6">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">

            <h1 className="text-2xl font-bold text-slate-800">Catálogo Académico</h1>
            {puedeGestionar && <button onClick={openNew} className="w-full bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 sm:w-auto">Nuevo</button>}

          </div>
          <div className="mb-4 flex flex-wrap gap-2 border-b">
            {tabs.map((t) => (
              <button key={t} onClick={() => setTab(t)} className={`min-h-11 px-4 py-2 -mb-px ${tab === t ? 'border-b-2 border-blue-600 text-blue-600 font-medium' : 'text-slate-600'}`}>{t}</button>
            ))}
          </div>
          {tab === 'Carreras' && (
            <div className="mb-4 flex flex-wrap gap-2">
              {tiposCarrera.map((tipo) => (
                <button key={tipo} onClick={() => setCarreraTipo(tipo)} className={`px-3 py-1.5 rounded-full text-sm ${carreraTipo === tipo ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600'}`}>
                  {tipo === 'SEMESTRAL' ? 'Semestralizadas' : 'Anualizadas'}
                </button>
              ))}
            </div>
          )}
          {error && <div className="mb-4 text-sm text-red-700 bg-red-50 border border-red-200 p-3 rounded">{error}</div>}
          {mensaje && <div className="mb-4 text-sm text-green-700 bg-green-50 border border-green-200 p-3 rounded">{mensaje}</div>}
          {loading ? <p>Cargando...</p> : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-sm">
                <thead><tr className="text-left border-b bg-slate-50">
                  <th className="p-3">Nombre</th>
                  {tab === 'Carreras' && <th className="p-3">Código</th>}
                  {tab === 'Carreras' && <th className="p-3">Cupo Máximo</th>}

                  {tab === 'Periodos Académicos' && <><th className="p-3">Inicio</th><th className="p-3">Fin</th></>}
                  {tab === 'Tipos de Trámite' && <th className="p-3">Descripción</th>}
                  {tab === 'Requisitos' && <th className="p-3">Obligatorio</th>}
                  <th className="p-3">Estado</th><th className="p-3">Acciones</th>
                </tr></thead>
                <tbody>
                  {itemsVisibles.map((it) => (
                    <tr key={it.id_carrera || it.id_gestion || it.id_tipo_tramite || it.id_requisito} className="border-b">
                      <td className="p-3">{it.nombre}</td>
                      {tab === 'Carreras' && <td className="p-3">{it.codigo}</td>}
                      {tab === 'Carreras' && <td className="p-3">{it.cupo_maximo ?? 'Sin límite'}</td>}
                      {tab === 'Periodos Académicos' && <><td className="p-3">{formatearFecha(it.fecha_inicio)}</td><td className="p-3">{formatearFecha(it.fecha_fin)}</td></>}
                      {tab === 'Tipos de Trámite' && <td className="p-3">{it.descripcion || '-'}</td>}
                      {tab === 'Requisitos' && <td className="p-3">{it.obligatorio ? 'Sí' : 'No'}</td>}
                      <td className="p-3"><span className={`px-2 py-1 rounded text-xs ${isActive(it) ? 'bg-green-100 text-green-700' : 'bg-slate-200 text-slate-600'}`}>{isActive(it) ? 'Activo' : 'Inactivo'}</span></td>
                      <td className="p-3">
                        <div className="flex flex-wrap gap-2">
                          {puedeGestionar && (
                            <>
                              <button type="button" onClick={() => openEdit(it)} className="inline-flex min-h-10 items-center px-2 text-blue-600 hover:underline">Editar</button>
                              {isActive(it) && <button type="button" onClick={() => deactivate(it)} className="inline-flex min-h-10 items-center px-2 text-red-600 hover:underline">Desactivar</button>}
                            </>
                          )}
                        </div>
                      </td>

                    </tr>
                  ))}
                  {!itemsVisibles.length && <tr><td className="p-4 text-slate-500" colSpan={6}>No hay registros.</td></tr>}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <Modal open={modal.open} title={`${modal.item ? 'Editar' : 'Nuevo'} - ${tab}`} onClose={close}>
          <form onSubmit={save} className="grid grid-cols-1 gap-3 md:grid-cols-2">

            <div><label className="block text-sm mb-1">{tab === 'Periodos Académicos' ? 'Periodo Académico' : 'Nombre'}</label><input className="w-full border rounded px-3 py-2" value={form.nombre || ''} onChange={(e) => setForm({ ...form, nombre: e.target.value })} placeholder={tab === 'Periodos Académicos' ? 'Ej. 1-2026' : undefined} required /></div>
            {tab === 'Carreras' && <div><label className="block text-sm mb-1">Código</label><input className="w-full border rounded px-3 py-2" value={form.codigo || ''} onChange={(e) => setForm({ ...form, codigo: e.target.value })} required /></div>}
            {tab === 'Carreras' && <div><label className="block text-sm mb-1">Cupo Máximo (opcional)</label><input type="number" min="1" max="10000" className="w-full border rounded px-3 py-2" value={form.cupo_maximo ?? ''} onChange={(e) => setForm({ ...form, cupo_maximo: e.target.value })} placeholder="Sin límite" /></div>}
            {tab === 'Carreras' && (
              <div>
                <label className="block text-sm mb-1">Tipo</label>
                <select className="w-full border rounded px-3 py-2" value={form.tipo || 'SEMESTRAL'} onChange={(e) => setForm({ ...form, tipo: e.target.value })} required>
                  {tiposCarrera.map((tipo) => (
                    <option key={tipo} value={tipo}>{tipo === 'SEMESTRAL' ? 'Semestralizada' : 'Anualizada'}</option>
                  ))}
                </select>
              </div>
            )}
            {tab === 'Periodos Académicos' && <>
              <div><label className="block text-sm mb-1">Fecha inicio</label><input type="date" className="w-full border rounded px-3 py-2" value={form.fecha_inicio || ''} onChange={(e) => setForm({ ...form, fecha_inicio: e.target.value })} /></div>
              <div><label className="block text-sm mb-1">Fecha fin</label><input type="date" className="w-full border rounded px-3 py-2" value={form.fecha_fin || ''} onChange={(e) => setForm({ ...form, fecha_fin: e.target.value })} /></div>
            </>}
            {(tab === 'Carreras' || tab === 'Tipos de Trámite' || tab === 'Requisitos') && <div><label className="block text-sm mb-1">Descripción</label><textarea className="w-full border rounded px-3 py-2" value={form.descripcion || ''} onChange={(e) => setForm({ ...form, descripcion: e.target.value })} /></div>}
            {tab === 'Requisitos' && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!form.obligatorio} onChange={(e) => setForm({ ...form, obligatorio: e.target.checked })} /> Obligatorio</label>}
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!(form.activo ?? form.activa ?? true)} onChange={(e) => setForm({ ...form, ...(tab === 'Periodos Académicos' ? { activa: e.target.checked } : { activo: e.target.checked }) })} /> Activo</label>
            <div className="flex flex-col gap-2 pt-2 sm:flex-row sm:justify-end md:col-span-2">
              <button type="button" onClick={close} className="w-full min-h-11 px-4 py-2 border rounded sm:w-auto">Cancelar</button>
              <button type="submit" disabled={guardando} className="w-full min-h-11 px-4 py-2 bg-blue-600 text-white rounded disabled:opacity-60 sm:w-auto">{guardando ? 'Guardando...' : 'Guardar'}</button>
            </div>

          </form>
        </Modal>
      </main>
    </div>
  );
}
