import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { getCarreras, getGestiones, getTiposTramite } from '../../services/catalogoService';
import { registrarPreregistro } from '../../services/preregistroService';

const EXTENSIONES_PERMITIDAS = ['pdf', 'jpg', 'jpeg', 'png'];
const TAMANO_MAXIMO = 5 * 1024 * 1024;

function mensajeArchivoInvalido(archivo) {
  if (!archivo) return '';
  const extension = archivo.name?.split('.').pop()?.toLowerCase() ?? '';
  if (!EXTENSIONES_PERMITIDAS.includes(extension)) return 'Solo se permiten archivos .pdf, .jpg, .jpeg o .png.';
  if (archivo.size > TAMANO_MAXIMO) return 'El archivo supera los 5MB permitidos.';
  return '';
}

export default function PreRegistro() {
  const [searchParams] = useSearchParams();
  const carreraSeleccionada = searchParams.get('carrera') || '';
  const [paso, setPaso] = useState(1);
  const [carreras, setCarreras] = useState([]);
  const [gestiones, setGestiones] = useState([]);
  const [tipos, setTipos] = useState([]);
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);
  const [resultado, setResultado] = useState(null);
  const [archivos, setArchivos] = useState({});
  const [form, setForm] = useState({
    ci: '', nombres: '', apellidos: '', email: '', telefono: '', colegio_procedencia: '',
    id_carrera: carreraSeleccionada, id_gestion: '', id_tipo_tramite: '',
  });

  useEffect(() => {
    (async () => {
      try {
        const [c, g, t] = await Promise.all([getCarreras(), getGestiones(), getTiposTramite()]);
        setCarreras(c || []);
        setGestiones(g || []);
        setTipos(t || []);
      } catch {
        setError('No se pudieron cargar los catálogos.');
      }
    })();
  }, []);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const validarPaso1 = () => {
    if (!form.ci || !form.nombres || !form.apellidos) { setError('CI, nombres y apellidos son obligatorios.'); return false; }
    return true;
  };
  const validarPaso2 = () => {
    if (!form.id_carrera || !form.id_gestion || !form.id_tipo_tramite) { setError('Debe seleccionar carrera, gestión y tipo de trámite.'); return false; }
    return true;
  };

  const next = () => { setError(''); if (paso === 1 && !validarPaso1()) return; if (paso === 2 && !validarPaso2()) return; setPaso(p => p + 1); };
  const back = () => { setError(''); setPaso(p => p - 1); };

  const submit = async () => {
    setError(''); if (!validarPaso2()) return;
    const correo = form.email.trim();
    if (correo && !correo.toLowerCase().endsWith('@gmail.com')) {
      setError('Por favor, ingrese un correo de Gmail (@gmail.com)');
      return;
    }
    for (const [, archivo] of Object.entries(archivos)) {
      const mensaje = mensajeArchivoInvalido(archivo);
      if (mensaje) { setError(mensaje); return; }
    }
    setCargando(true);
    try {
      const documentos = Object.entries(archivos)
        .filter(([, archivo]) => archivo)
        .map(([id_requisito, archivo]) => ({ id_requisito, archivo }));
      const data = await registrarPreregistro({ ...form, documentos });
      setResultado(data);
    } catch (e) {
      const errs = e.response?.data?.errors;
      setError(errs ? Object.values(errs).flat().join(' ') : (e.response?.data?.mensaje || 'Error al registrar el pre-registro.'));
    } finally { setCargando(false); }
  };

  if (resultado) {
    return (
      <div className="theme-page flex-1 flex flex-col">
        <BannerIngreso />
        <div className="flex flex-1 items-center justify-center p-4">
          <div className="theme-surface w-full max-w-lg rounded-xl p-5 text-center shadow-lg sm:p-8">
            <div className="mb-3 text-4xl text-green-600 sm:text-5xl">✓</div>
            <h1 className="text-2xl font-bold">Pre-registro exitoso</h1>
            <p className="mt-2">Su código de pre-registro es:</p>
            <div className="mt-4 break-all rounded bg-blue-50 py-3 font-mono text-2xl font-bold text-blue-700 sm:text-3xl">{resultado.codigo_preregistro}</div>
            <p className="mt-4 text-sm leading-snug opacity-80">Guarde este código para consultar el estado de su trámite.</p>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
              <Link to="/consulta" className="inline-flex min-h-11 w-full items-center justify-center rounded-md bg-blue-600 px-4 py-2 text-white sm:w-auto">Consultar estado</Link>
              <Link to="/login" className="inline-flex min-h-11 w-full items-center justify-center rounded-md border px-4 py-2 sm:w-auto">Iniciar sesión</Link>
            </div>
          </div>
        </div>
      </div>
    );
  }


  return (
    <div className="theme-page min-h-screen">
      <BannerIngreso />
      <div className="py-10 px-4">
        <div className="mx-auto max-w-3xl rounded-xl theme-surface p-4 shadow-lg sm:p-5 md:p-8">

        <div className="mb-6 flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <h1 className="text-xl font-bold text-slate-800 sm:text-2xl">Pre-Registro Web</h1>
            <p className="text-sm text-slate-500">Complete los datos para iniciar su trámite</p>
          </div>
          <div className="shrink-0 text-sm text-slate-500">Paso {paso} de 3</div>
        </div>
        <div className="flex mb-6">
          {[1,2,3].map(n => <div key={n} className={`flex-1 h-2 rounded ${n <= paso ? 'bg-blue-600' : 'bg-slate-200'} ${n<3?'mr-2':''}`} />)}
        </div>
        {error && <div className="mb-4 text-sm text-red-700 bg-red-50 border border-red-200 p-3 rounded">{error}</div>}

        {paso === 1 && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="CI *"><input className="input" value={form.ci} onChange={e=>set('ci',e.target.value)} /></Field>
            <Field label="Nombres *"><input className="input" value={form.nombres} onChange={e=>set('nombres',e.target.value)} /></Field>
            <Field label="Apellidos *"><input className="input" value={form.apellidos} onChange={e=>set('apellidos',e.target.value)} /></Field>
            <Field label="Correo electrónico"><input type="email" className="input" value={form.email} onChange={e=>set('email',e.target.value)} /></Field>
            <Field label="Teléfono"><input className="input" value={form.telefono} onChange={e=>set('telefono',e.target.value)} /></Field>
            <Field label="Colegio de procedencia"><input className="input" value={form.colegio_procedencia} onChange={e=>set('colegio_procedencia',e.target.value)} /></Field>
          </div>
        )}

        {paso === 2 && (
          <div className="grid grid-cols-1 gap-4">
            <Field label="Carrera *">
              <select className="input" value={form.id_carrera} onChange={e=>set('id_carrera',e.target.value)}>
                <option value="">Seleccione una carrera</option>
                {carreras.map(c => <option key={c.id_carrera} value={c.id_carrera}>{c.nombre}</option>)}
              </select>
            </Field>
            <Field label="Gestión *">
              <select className="input" value={form.id_gestion} onChange={e=>set('id_gestion',e.target.value)}>
                <option value="">Seleccione una gestión</option>
                {gestiones.map(g => <option key={g.id_gestion} value={g.id_gestion}>{g.nombre}</option>)}
              </select>
            </Field>
            <Field label="Tipo de trámite *">
              <select className="input" value={form.id_tipo_tramite} onChange={e=>set('id_tipo_tramite',e.target.value)}>
                <option value="">Seleccione un tipo de trámite</option>
                {tipos.map(t => <option key={t.id_tipo_tramite} value={t.id_tipo_tramite}>{t.nombre}</option>)}
              </select>
            </Field>
          </div>
        )}

        {paso === 3 && (
          <>
            <div className="space-y-2 rounded-lg bg-slate-50 p-4 text-sm break-words [overflow-wrap:anywhere]">
              <p><span className="font-medium">CI:</span> {form.ci}</p>
              <p><span className="font-medium">Nombre:</span> {form.nombres} {form.apellidos}</p>
              <p><span className="font-medium">Email:</span> {form.email || '-'}</p>
              <p><span className="font-medium">Teléfono:</span> {form.telefono || '-'}</p>
              <p><span className="font-medium">Colegio:</span> {form.colegio_procedencia || '-'}</p>
              <p><span className="font-medium">Carrera:</span> {carreras.find(c=>c.id_carrera===form.id_carrera)?.nombre}</p>
              <p><span className="font-medium">Gestión:</span> {gestiones.find(g=>g.id_gestion===form.id_gestion)?.nombre}</p>
              <p><span className="font-medium">Tipo trámite:</span> {tipos.find(t=>t.id_tipo_tramite===form.id_tipo_tramite)?.nombre || form.id_tipo_tramite}</p>
            </div>

            {(tipos.find(t => t.id_tipo_tramite === form.id_tipo_tramite)?.requisitos || []).length > 0 && (
              <div className="mt-4 border rounded-lg p-4">
                <h2 className="font-medium text-slate-800 mb-3">Documentos digitales</h2>
                <div className="space-y-3">
                  {tipos.find(t => t.id_tipo_tramite === form.id_tipo_tramite).requisitos.map((requisito) => (
                    <Field key={requisito.id_requisito} label={`${requisito.nombre}${requisito.obligatorio ? ' *' : ''}`}>
                      <input
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png"
                        className="input"
                        onChange={(e) => {
                          const archivo = e.target.files?.[0] || null;
                          const mensaje = mensajeArchivoInvalido(archivo);
                          if (mensaje) {
                            setError(mensaje);
                            setArchivos((actuales) => ({
                              ...actuales,
                              [requisito.id_requisito]: null,
                            }));
                            e.target.value = '';
                            return;
                          }
                          setError('');
                          setArchivos((actuales) => ({
                            ...actuales,
                            [requisito.id_requisito]: archivo,
                          }));
                        }}
                      />
                    </Field>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-between">
          {paso > 1 ? <button onClick={back} className="inline-flex min-h-11 w-full items-center justify-center rounded-md border px-4 py-2 sm:w-auto">Atrás</button> : <Link to="/login" className="inline-flex min-h-11 w-full items-center justify-center rounded-md border px-4 py-2 text-center sm:w-auto">Volver</Link>}
          {paso < 3 ? <button onClick={next} className="inline-flex min-h-11 w-full items-center justify-center rounded-md bg-blue-600 px-4 py-2 text-white sm:w-auto">Siguiente</button>
            : <button onClick={submit} disabled={cargando} className="inline-flex min-h-11 w-full items-center justify-center rounded-md bg-green-600 px-4 py-2 text-white disabled:opacity-60 sm:w-auto">{cargando ? 'Enviando...' : 'Confirmar y enviar'}</button>}
        </div>

        </div>
        <style>{`.input{width:100%;min-height:2.75rem;border:1px solid var(--app-border);background:var(--app-surface);color:var(--app-text);border-radius:0.375rem;padding:0.625rem 0.75rem;font-size:1rem}.input:focus{outline:none;box-shadow:0 0 0 2px var(--app-primary)}`}</style>
      </div>
    </div>
  );
}

function BannerIngreso() {
  return (
    <div className="theme-banner w-full px-4 py-3 text-center text-sm font-semibold shadow">
      Bienvenido al Ingreso Libre Planificado - Gestión I/2027
    </div>
  );
}

function Field({ label, children }) {
  return <div><label className="block text-sm font-medium mb-1">{label}</label>{children}</div>;
}

