import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { buscarGlobal } from '../../services/busquedaService';

const GRUPOS = [
  ['POSTULANTE', 'Postulantes'],
  ['EXPEDIENTE', 'Expedientes'],
  ['ORDEN_PAGO', 'Órdenes de pago'],
  ['CARRERA', 'Carreras'],
];

function destinoResultado(resultado, hasPermiso) {
  switch (resultado.tipo) {
    case 'POSTULANTE':
      return hasPermiso('ver_ventanilla')
        ? `/admin/ventanilla?ci=${encodeURIComponent(resultado.detalle.replace(/^CI:\s*/, ''))}`
        : null;
    case 'EXPEDIENTE':
      return hasPermiso('validar_documentos')
        ? `/admin/revision-documentos?expediente=${encodeURIComponent(resultado.id)}`
        : hasPermiso('ver_ventanilla')
          ? `/admin/seguimiento?codigo=${encodeURIComponent(resultado.titulo)}`
          : null;
    case 'ORDEN_PAGO':
      return hasPermiso(['gestionar_pagos', 'registrar_recibos'])
        ? `/admin/ordenes-pago?numero_orden=${encodeURIComponent(resultado.titulo)}`
        : null;
    case 'CARRERA':
      return hasPermiso('ver_catalogo') ? '/admin/catalogo' : null;
    default:
      return null;
  }
}

export default function BuscadorGlobal() {
  const [consulta, setConsulta] = useState('');
  const [resultados, setResultados] = useState([]);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');
  const [abierto, setAbierto] = useState(false);
  const contenedor = useRef(null);
  const navigate = useNavigate();
  const { hasPermiso } = useAuth();

  const resultadosPermitidos = useMemo(
    () => resultados.filter((resultado) => destinoResultado(resultado, hasPermiso)),
    [resultados, hasPermiso]
  );

  useEffect(() => {
    const termino = consulta.trim();
    if (termino.length < 2) return undefined;

    let activo = true;
    const temporizador = setTimeout(() => {
      buscarGlobal(termino)
        .then((datos) => {
          if (activo) {
            setResultados(datos);
            setAbierto(true);
          }
        })
        .catch((err) => {
          if (activo) {
            setResultados([]);
            setError(err?.response?.data?.mensaje || 'No se pudo realizar la búsqueda.');
          }
        })
        .finally(() => {
          if (activo) setCargando(false);
        });
    }, 300);

    return () => {
      activo = false;
      clearTimeout(temporizador);
    };
  }, [consulta]);

  useEffect(() => {
    const manejarClic = (evento) => {
      if (contenedor.current && !contenedor.current.contains(evento.target)) {
        setAbierto(false);
      }
    };

    document.addEventListener('mousedown', manejarClic);
    return () => document.removeEventListener('mousedown', manejarClic);
  }, []);

  const seleccionar = (resultado) => {
    const destino = destinoResultado(resultado, hasPermiso);
    if (!destino) return;
    setAbierto(false);
    setConsulta('');
    setResultados([]);
    navigate(destino);
  };

  const gruposConResultados = GRUPOS
    .map(([tipo, titulo]) => ({
      tipo,
      titulo,
      resultados: resultadosPermitidos.filter((resultado) => resultado.tipo === tipo),
    }))
    .filter((grupo) => grupo.resultados.length > 0);

  return (
    <div ref={contenedor} className="relative w-full max-w-md">
      <label className="sr-only" htmlFor="buscador-global">Búsqueda administrativa</label>
      <input
        id="buscador-global"
        type="search"
        value={consulta}
        onChange={(evento) => {
          const valor = evento.target.value;
          setConsulta(valor);
          setAbierto(true);

          if (valor.trim().length < 2) {
            setResultados([]);
            setCargando(false);
            setError('');
          } else {
            setCargando(true);
            setError('');
          }
        }}
        onKeyDown={(evento) => {
          if (evento.key === 'Escape') setAbierto(false);
          if (evento.key === 'Enter' && resultadosPermitidos[0]) {
            evento.preventDefault();
            seleccionar(resultadosPermitidos[0]);
          }
        }}
        placeholder="Buscar C.I., EXP-..., PRE-... o nombre..."
        className="min-h-11 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
        role="combobox"
        aria-autocomplete="list"
        aria-label="Buscador global"
        aria-expanded={abierto && consulta.trim().length >= 2}
        aria-controls={abierto && consulta.trim().length >= 2 ? 'resultados-busqueda-global' : undefined}
        autoComplete="off"
      />

      {cargando && (
        <span className="absolute right-3 top-3 text-xs text-slate-500" aria-live="polite">
          Buscando...
        </span>
      )}

      {abierto && consulta.trim().length >= 2 && (
        <div
          id="resultados-busqueda-global"
          className="theme-surface absolute z-30 mt-1 max-h-[70vh] w-full overflow-y-auto rounded-md border border-slate-200 bg-white shadow-lg"
        >
          {error && <p className="px-3 py-2 text-sm text-red-600" role="alert">{error}</p>}

          {!error && resultados.length === 0 && !cargando && (
            <p className="px-3 py-2 text-sm text-slate-500">Sin resultados.</p>
          )}

          {!error && resultados.length > 0 && resultadosPermitidos.length === 0 && (
            <p className="px-3 py-2 text-sm text-slate-500">
              No tiene permisos para abrir los resultados encontrados.
            </p>
          )}

          {!error && gruposConResultados.map((grupo) => (
            <section key={grupo.tipo} aria-label={grupo.titulo}>
              <h2 className="bg-slate-50 px-3 py-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                {grupo.titulo}
              </h2>
              {grupo.resultados.map((resultado) => (
                <button
                  key={`${resultado.tipo}-${resultado.id}`}
                  type="button"
                  onClick={() => seleccionar(resultado)}
                  className="block min-h-14 w-full border-b border-slate-100 px-3 py-2 text-left last:border-b-0 hover:bg-slate-50"
                >
                  <span translate="no" className="notranslate block text-sm font-medium text-slate-800">{resultado.titulo}</span>
                  <span translate="no" className="notranslate block text-xs text-slate-500">{resultado.detalle}</span>
                </button>
              ))}
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
