import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { buscarGlobal } from '../../services/busquedaService';

export default function BuscadorGlobal() {
  const [consulta, setConsulta] = useState('');
  const [resultados, setResultados] = useState([]);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');
  const [abierto, setAbierto] = useState(false);
  const contenedor = useRef(null);
  const navigate = useNavigate();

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
            const data = err?.response?.data;
            setError(data?.mensaje || 'No se pudo realizar la búsqueda.');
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
    setAbierto(false);
    setConsulta('');
    setResultados([]);
    navigate(resultado.url);
  };

  return (
    <div ref={contenedor} className="relative w-full max-w-md">
      <input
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
        }}
        placeholder="Buscar por C.I., expediente o carrera…"
        className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
        aria-label="Buscador global"
      />

      {cargando && (
        <span className="absolute right-3 top-2 text-xs text-slate-500">Buscando…</span>
      )}

      {abierto && consulta.trim().length >= 2 && (
        <div className="absolute z-20 mt-1 w-full rounded-md border border-slate-200 bg-white shadow-lg">
          {error && <p className="px-3 py-2 text-sm text-red-600">{error}</p>}

          {!error && resultados.length === 0 && !cargando && (
            <p className="px-3 py-2 text-sm text-slate-500">Sin resultados.</p>
          )}

          {!error &&
            resultados.map((resultado) => (
              <button
                key={`${resultado.tipo}-${resultado.id}`}
                type="button"
                onClick={() => seleccionar(resultado)}
                className="block w-full border-b border-slate-100 px-3 py-2 text-left last:border-b-0 hover:bg-slate-50"
              >
                <span className="block text-xs font-semibold text-blue-600">{resultado.tipo}</span>
                <span className="block text-sm font-medium text-slate-800">{resultado.titulo}</span>
                <span className="block text-xs text-slate-500">{resultado.detalle}</span>
              </button>
            ))}
        </div>
      )}
    </div>
  );
}
