import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { getCarreras, getRequisitos } from '../../services/catalogoService';

function mensajeBackend(error, porDefecto) {
  const data = error?.response?.data;
  if (data?.mensaje) return data.mensaje;
  if (data?.errors && typeof data.errors === 'object') {
    return Object.values(data.errors).flat().join(' ');
  }
  if (data?.message && /[áéíóúñ¿¡]/i.test(data.message)) return data.message;
  return porDefecto;
}

function cupoAgotado(carrera) {
  return carrera.cupos_disponibles !== null
    && carrera.cupos_disponibles !== undefined
    && carrera.cupos_disponibles <= 0;
}

function etiquetaCupo(carrera) {
  if (carrera.cupos_disponibles === null || carrera.cupos_disponibles === undefined) return null;
  return cupoAgotado(carrera)
    ? 'Cupo Lleno'
    : `Cupos disponibles: ${carrera.cupos_disponibles}`;
}

export default function OfertaAcademica() {
  const navigate = useNavigate();
  const [carreras, setCarreras] = useState([]);
  const [requisitos, setRequisitos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [seleccionada, setSeleccionada] = useState(null);

  const cargar = useCallback(async () => {
    setCargando(true);
    setError('');
    try {
      const [listaCarreras, listaRequisitos] = await Promise.all([
        getCarreras(),
        getRequisitos(),
      ]);
      setCarreras((listaCarreras || []).filter((carrera) => carrera.activo !== false));
      setRequisitos(listaRequisitos || []);
    } catch (err) {
      setError(mensajeBackend(err, 'No se pudo cargar la oferta académica.'));
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const preRegistrarme = (carrera) => {
    navigate('/preregistro?carrera=' + carrera.id_carrera);
  };

  const renderSeccion = (titulo, lista) => (
    <section className="mt-8">
      <h2 className="text-xl font-semibold text-slate-800">{titulo}</h2>
      <div className="mt-4 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {lista.map((carrera) => (
          <article
            key={carrera.id_carrera}
            className="flex flex-col rounded-xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-blue-300 hover:shadow-md"
          >
            <span className="w-fit rounded-full bg-blue-50 px-2 py-1 text-xs font-medium text-blue-700">
              {carrera.plan ? `${carrera.codigo}-${carrera.plan}` : carrera.codigo}
            </span>
            {etiquetaCupo(carrera) && (
              <span
                className={`mt-2 w-fit rounded-full px-2 py-1 text-xs font-medium ${
                  cupoAgotado(carrera)
                    ? 'bg-red-100 text-red-700'
                    : 'bg-green-100 text-green-700'
                }`}
              >
                {etiquetaCupo(carrera)}
              </span>
            )}
            <h3 className="mt-3 text-lg font-semibold text-slate-800">{carrera.nombre}</h3>
            <p className="mt-2 flex-1 text-sm text-slate-600">
              {carrera.descripcion || 'Descripción no disponible.'}
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setSeleccionada(carrera)}
                className="w-full min-h-11 rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 md:w-auto"
              >
                Ver requisitos
              </button>
              <button
                type="button"
                onClick={() => preRegistrarme(carrera)}
                disabled={cupoAgotado(carrera)}
                title={cupoAgotado(carrera) ? 'Cupo Lleno' : undefined}
                className="w-full min-h-11 rounded-md bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600 md:w-auto"
              >
                Pre-Registrarme
              </button>
            </div>
          </article>
        ))}

        {!lista.length && (
          <div className="col-span-1 rounded-xl bg-white p-6 text-center text-slate-500 shadow-sm sm:p-8 md:col-span-2 lg:col-span-3">
            No hay carreras activas en esta modalidad.
          </div>
        )}
      </div>
    </section>
  );

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
          <div className="flex flex-col gap-4 rounded-xl bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-6">
            <div>
              <h1 className="text-2xl font-bold text-slate-800 sm:text-3xl">Oferta Académica</h1>
              <p className="mt-2 text-sm text-slate-600">
                Conozca las carreras activas y los requisitos que deberá presentar antes de iniciar su pre-registro.
              </p>
            </div>
            <Link
              to="/preregistro"
              className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-lg bg-green-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-green-700"
            >
              Iniciar Pre-Registro
            </Link>
      </div>

      {error && (
        <div className="mt-6 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {cargando ? (
        <p className="mt-8 text-center text-slate-500">Cargando carreras…</p>
      ) : (
        <>
          {renderSeccion(
            'Carreras Semestralizadas',
            carreras.filter((carrera) => (carrera.tipo || 'SEMESTRAL') === 'SEMESTRAL')
          )}
          {renderSeccion(
            'Carreras Anualizadas',
            carreras.filter((carrera) => carrera.tipo === 'ANUAL')
          )}
        </>
      )}

      {seleccionada && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4">
          <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white p-5 shadow-xl sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <span className="rounded-full bg-blue-50 px-2 py-1 text-xs font-medium text-blue-700">
                  {seleccionada.plan ? `${seleccionada.codigo}-${seleccionada.plan}` : seleccionada.codigo}
                </span>
                {etiquetaCupo(seleccionada) && (
                  <span
                    className={`mt-2 block w-fit rounded-full px-2 py-1 text-xs font-medium ${
                      cupoAgotado(seleccionada)
                        ? 'bg-red-100 text-red-700'
                        : 'bg-green-100 text-green-700'
                    }`}
                  >
                    {etiquetaCupo(seleccionada)}
                  </span>
                )}
                <h2 className="mt-2 text-xl font-bold text-slate-800 sm:text-2xl">{seleccionada.nombre}</h2>
              </div>
              <button
                type="button"
                onClick={() => setSeleccionada(null)}
                className="min-h-11 min-w-11 shrink-0 rounded-md p-2 text-slate-500 hover:bg-slate-100"
                aria-label="Cerrar detalle"
              >
                ✕
              </button>
            </div>

            <section className="mt-5">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
                Descripción
              </h3>
              <p className="mt-2 text-sm text-slate-700">
                {seleccionada.descripcion || 'Descripción no disponible.'}
              </p>
            </section>

            <section className="mt-6">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
                Requisitos exigidos
              </h3>
              {requisitos.length ? (
                <ul className="mt-3 space-y-2">
                  {requisitos.map((requisito) => (
                    <li key={requisito.id_requisito} className="rounded-lg border border-slate-200 p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-sm font-medium text-slate-800">{requisito.nombre}</span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                            requisito.obligatorio
                              ? 'bg-red-100 text-red-700'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {requisito.obligatorio ? 'Obligatorio' : 'Opcional'}
                        </span>
                      </div>
                      {requisito.descripcion && (
                        <p className="mt-1 text-sm text-slate-600">{requisito.descripcion}</p>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-sm text-slate-500">
                  No hay requisitos publicados en este momento.
                </p>
              )}
            </section>

            <div className="mt-6 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setSeleccionada(null)}
                className="w-full min-h-11 rounded-md border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-100 md:w-auto"
              >
                Cerrar
              </button>
              <button
                type="button"
                onClick={() => preRegistrarme(seleccionada)}
                disabled={cupoAgotado(seleccionada)}
                title={cupoAgotado(seleccionada) ? 'Cupo Lleno' : undefined}
                className="w-full min-h-11 rounded-md bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600 md:w-auto"
              >
                Pre-Registrarme en esta carrera
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
