import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  consultarEstado,
  consultarEstadoPorCodigo,
  urlComprobantePublico,
} from '../../services/preregistroService';

function ListaDocumentos({ titulo, documentos }) {
  return (
    <div className="mt-2">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{titulo}</p>
      {documentos.length === 0 ? (
        <p className="text-xs text-slate-400">Ninguno.</p>
      ) : (
        <ul className="mt-1 space-y-1">
          {documentos.map((documento, indice) => (
            <li key={documento.id_documento ?? `${titulo}-${indice}`} className="text-xs text-slate-600">
              {documento.nombre}
              {documento.fecha_validacion && (
                <span className="block text-slate-500">Validado: {documento.fecha_validacion}</span>
              )}
              {documento.observacion && (
                <span className="block text-red-600">Motivo: {documento.observacion}</span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Etapa({ paso, resultado }) {
  return (
    <li className="relative pb-6 pl-7 last:pb-0">
      <span className="absolute -left-3 top-0 flex h-6 w-6 items-center justify-center rounded-full bg-white text-sm shadow-sm">
        {paso.completado ? '✅' : '⏳'}
      </span>
      <p className="text-sm font-semibold text-slate-800">{paso.etiqueta}</p>
      <p className="text-xs text-slate-500">{paso.detalle}</p>

      {paso.clave === 'documentos' && (
        <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
          <ListaDocumentos titulo="Validados" documentos={resultado.documentos.validados} />
          <ListaDocumentos titulo="Observados" documentos={resultado.documentos.observados} />
          <ListaDocumentos titulo="Pendientes" documentos={resultado.documentos.pendientes} />
        </div>
      )}

      {paso.clave === 'pagos' && resultado.pagos.ordenes.length > 0 && (
        <ul className="mt-2 space-y-1">
          {resultado.pagos.ordenes.map((orden) => (
            <li key={orden.numero_orden} className="text-xs text-slate-600">
              {orden.numero_orden} · {orden.monto_total} Bs ·{' '}
              {orden.recibo
                ? `Recibo ${orden.recibo.numero_recibo} (${orden.recibo.estado})`
                : 'Sin recibo registrado'}
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

export default function ConsultaEstado() {
  const [pestana, setPestana] = useState('detallado');
  const [ci, setCi] = useState('');
  const [codigo, setCodigo] = useState('');
  const [codigoPublico, setCodigoPublico] = useState('');
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);
  const [resultado, setResultado] = useState(null);
  const [resultadoCodigo, setResultadoCodigo] = useState(null);

  const submit = async (evento) => {
    evento.preventDefault();
    setError('');
    setResultado(null);
    setResultadoCodigo(null);

    if (!ci.trim() || !codigo.trim()) {
      setError('Ingrese su CI y su código PRE-/EXP- para consultar.');
      return;
    }

    setCargando(true);

    try {
      const data = await consultarEstado(ci.trim(), codigo.trim());
      setResultado(data);
    } catch (err) {
      setError(err.response?.data?.mensaje || 'No se pudo consultar el estado.');
    } finally {
      setCargando(false);
    }
  };

  const submitCodigo = async (evento) => {
    evento.preventDefault();
    setError('');
    setResultadoCodigo(null);
    setResultado(null);

    if (!codigoPublico.trim()) {
      setError('Ingrese un código PRE-/EXP- para consultar.');
      return;
    }

    setCargando(true);

    try {
      const data = await consultarEstadoPorCodigo(codigoPublico.trim());
      setResultadoCodigo(data);
    } catch (err) {
      setError(err.response?.data?.mensaje || 'No se pudo consultar el estado.');
    } finally {
      setCargando(false);
    }
  };

  const expediente = resultado?.expediente;

  return (
    <div className="flex-1 bg-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-3xl rounded-xl bg-white p-5 shadow-lg sm:p-8">
        <h1 className="text-xl font-bold text-slate-800 sm:text-2xl">Consulta de Estado</h1>
        <p className="text-slate-500 text-sm mt-1 mb-4">
          Elija una modalidad de consulta.
        </p>

        <div className="mb-5 flex flex-wrap gap-2 border-b border-slate-200">
          <button
            type="button"
            onClick={() => {
              setPestana('detallado');
              setError('');
            }}
            className={`px-3 py-2 text-sm font-medium ${
              pestana === 'detallado'
                ? 'border-b-2 border-blue-600 text-blue-700'
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            Consultar con CI + código
          </button>
          <button
            type="button"
            onClick={() => {
              setPestana('codigo');
              setError('');
            }}
            className={`px-3 py-2 text-sm font-medium ${
              pestana === 'codigo'
                ? 'border-b-2 border-blue-600 text-blue-700'
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            Consultar solo por código
          </button>
        </div>

        {error && (
          <div className="mb-4 text-sm text-red-700 bg-red-50 border border-red-200 p-3 rounded">
            {error}
          </div>
        )}

        {pestana === 'detallado' && (
          <form onSubmit={submit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">CI</label>
              <input
                className="w-full min-h-11 rounded-md border border-slate-300 px-3 py-2.5 text-base focus:outline-none focus:ring-2 focus:ring-blue-500"
                value={ci}
                onChange={(evento) => setCi(evento.target.value)}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Código PRE- o EXP-
              </label>
              <input
                className="w-full min-h-11 rounded-md border border-slate-300 px-3 py-2.5 text-base focus:outline-none focus:ring-2 focus:ring-blue-500"
                value={codigo}
                onChange={(evento) => setCodigo(evento.target.value)}
                placeholder="PRE-2026-001 o EXP-2026-001"
              />
            </div>
            <button
              type="submit"
              disabled={cargando}
              className="w-full min-h-11 rounded-md bg-blue-600 py-2.5 text-white hover:bg-blue-700 disabled:opacity-60 md:w-auto md:self-start"
            >
              {cargando ? 'Consultando…' : 'Consultar'}
            </button>
          </form>
        )}

        {pestana === 'codigo' && (
          <form onSubmit={submitCodigo} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Código PRE- o EXP-
              </label>
              <input
                className="w-full min-h-11 rounded-md border border-slate-300 px-3 py-2.5 text-base focus:outline-none focus:ring-2 focus:ring-blue-500"
                value={codigoPublico}
                onChange={(evento) => setCodigoPublico(evento.target.value)}
                placeholder="PRE-2026-001 o EXP-2026-001"
              />
            </div>
            <button
              type="submit"
              disabled={cargando}
              className="w-full min-h-11 rounded-md bg-blue-600 py-2.5 text-white hover:bg-blue-700 disabled:opacity-60 md:w-auto md:self-start"
            >
              {cargando ? 'Consultando…' : 'Consultar'}
            </button>
          </form>
        )}

        {pestana === 'codigo' && resultadoCodigo && (
          <div className="mt-6 space-y-2 border-t pt-5 text-sm break-words [overflow-wrap:anywhere]">
            <p><span className="font-medium">Código:</span> {resultadoCodigo.codigo}</p>
            <p>
              <span className="font-medium">Estado:</span>{' '}
              <span className="px-2 py-1 rounded bg-blue-100 text-blue-700">
                {resultadoCodigo.estado_label}
              </span>
            </p>

            <h2 className="pt-4 text-base font-semibold text-slate-800">Seguimiento simplificado</h2>
            <ul className="mt-2 space-y-1">
              {resultadoCodigo.timeline_simplificado.map((paso, indice) => (
                <li key={`${paso.accion}-${indice}`} className="text-xs text-slate-600">
                  {paso.accion} · {paso.fecha}
                </li>
              ))}
            </ul>

            <a
              href={urlComprobantePublico(resultadoCodigo.codigo)}
              target="_blank"
              rel="noreferrer"
              className="mt-4 inline-flex min-h-11 items-center rounded-md bg-blue-600 px-4 py-2.5 text-white hover:bg-blue-700"
            >
              Descargar comprobante PDF
            </a>
          </div>
        )}

        {pestana === 'detallado' && resultado && expediente && (
          <div className="mt-6 space-y-2 border-t pt-5 text-sm break-words [overflow-wrap:anywhere]">
            <p><span className="font-medium">Código EXP:</span> {expediente.codigo_expediente ?? '—'}</p>
            <p><span className="font-medium">Código de pre-registro:</span> {expediente.codigo_preregistro ?? '—'}</p>
            <p>
              <span className="font-medium">Estado:</span>{' '}
              <span className="px-2 py-1 rounded bg-blue-100 text-blue-700">
                {expediente.estado_legible ?? expediente.estado}
              </span>
            </p>
            <p>
              <span className="font-medium">Postulante:</span> {expediente.postulante?.nombres}{' '}
              {expediente.postulante?.apellidos}
            </p>
            <p><span className="font-medium">Carrera:</span> {expediente.carrera?.nombre}</p>
            <p><span className="font-medium">Gestión:</span> {expediente.gestion?.nombre}</p>

            <h2 className="pt-4 text-base font-semibold text-slate-800">Seguimiento</h2>
            <ol className="mt-4 ml-3 border-l-2 border-blue-100">
              {resultado.timeline.map((paso) => (
                <Etapa key={paso.clave} paso={paso} resultado={resultado} />
              ))}
            </ol>
          </div>
        )}

        <div className="mt-6 text-center">
          <Link to="/preregistro" className="inline-flex min-h-11 items-center text-sm text-blue-600 hover:underline">
            Ir a pre-registro
          </Link>
        </div>
      </div>
    </div>
  );
}
