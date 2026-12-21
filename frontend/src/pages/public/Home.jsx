import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getCarreras, getGestiones, getRequisitos } from '../../services/catalogoService';

function mensajeBackend(error, porDefecto) {
  const data = error?.response?.data;
  if (data?.mensaje) return data.mensaje;
  if (data?.errors && typeof data.errors === 'object') {
    return Object.values(data.errors).flat().join(' ');
  }
  if (data?.message && /[áéíóúñ¿¡]/i.test(data.message)) return data.message;
  return porDefecto;
}

function ColumnaCarreras({ titulo, carreras }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-lg font-semibold text-slate-800">{titulo}</h3>
        <span className="shrink-0 whitespace-nowrap rounded-full bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700">
          Total: {carreras.length} {carreras.length === 1 ? 'carrera' : 'carreras'}
        </span>
      </div>

      {carreras.length ? (
        <ul className="mt-4 space-y-2">
          {carreras.map((carrera) => (
            <li
              key={carrera.id_carrera}
              className="rounded-lg border border-slate-100 bg-slate-50 px-3 py-2"
            >
              <p className="text-sm font-medium text-slate-800">{carrera.nombre}</p>
              <p className="text-xs text-slate-500">
                {carrera.plan ? `${carrera.codigo}-${carrera.plan}` : carrera.codigo}
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 text-sm text-slate-500">No hay carreras activas en esta modalidad.</p>
      )}
    </div>
  );
}

export default function Home() {
  const [carreras, setCarreras] = useState([]);
  const [requisitos, setRequisitos] = useState([]);
  const [gestiones, setGestiones] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');

  const cargar = useCallback(async () => {
    setCargando(true);
    setError('');
    try {
      const [listaCarreras, listaRequisitos, listaGestiones] = await Promise.all([
        getCarreras(),
        getRequisitos(),
        getGestiones().catch(() => []),
      ]);
      setCarreras(listaCarreras || []);
      setRequisitos(listaRequisitos || []);
      setGestiones((listaGestiones || []).filter((g) => g.activa !== false));
    } catch (err) {
      setError(mensajeBackend(err, 'No se pudo cargar la información de admisión.'));
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const semestralizadas = carreras.filter(
    (carrera) => (carrera.tipo || 'SEMESTRAL') === 'SEMESTRAL' && carrera.activo !== false
  );
  const anualizadas = carreras.filter(
    (carrera) => carrera.tipo === 'ANUAL' && carrera.activo !== false
  );

  return (
    <div className="flex-1">
      <section className="theme-hero">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16 lg:py-20">
          <Link
            to="/"
            className="inline-block text-sm font-semibold uppercase tracking-[0.2em] text-white/80 hover:text-white sm:tracking-[0.3em]"
          >
            FICH · UAGRM
          </Link>
          <h1 className="mt-4 max-w-4xl text-3xl font-bold leading-tight sm:text-4xl lg:text-5xl">
            Bienvenido a la FICH - Ingreso Libre
          </h1>
          <p className="mt-5 max-w-2xl text-base text-white/90 sm:text-lg">
            Inicie su pre-registro en línea y conozca las carreras, requisitos y pasos del proceso{' '}
            {gestiones.length > 0 ? (
              <>
                de admisión de la Gestión{' '}
                <span translate="no" className="notranslate font-semibold">
                  {gestiones.map((g) => g.nombre).join(' / ')}
                </span>
                .
              </>
            ) : (
              'de admisión de la gestión académica vigente.'
            )}
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-4">
            <Link
              to="/preregistro"
              className="theme-primary inline-flex min-h-11 w-full items-center justify-center rounded-lg px-6 py-3 text-center text-sm font-semibold shadow-lg transition hover:opacity-90 md:w-auto"
            >
              Iniciar Pre-Registro
            </Link>
            <Link
              to="/consulta"
              className="inline-flex min-h-11 w-full items-center justify-center rounded-lg border border-white/70 px-6 py-3 text-center text-sm font-semibold text-white transition hover:bg-white/10 md:w-auto"
            >
              Consultar mi trámite
            </Link>
            <Link
              to="/login"
              className="inline-flex min-h-11 w-full items-center justify-center rounded-lg border border-white/70 px-6 py-3 text-center text-sm font-semibold text-white transition hover:bg-white/10 md:w-auto"
            >
              Acceso Administrativo
            </Link>
          </div>
        </div>
      </section>

      <section aria-labelledby="guia-rapida" className="theme-surface border-b">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 id="guia-rapida" className="text-2xl font-bold text-slate-800 sm:text-3xl">
                ¿Cómo hacer mi pre-registro?
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Guía rápida en 5 pasos para completar tu trámite en línea.
              </p>
            </div>
            <Link
              to="/preregistro"
              className="inline-flex min-h-11 items-center justify-center rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-blue-700"
            >
              Iniciar pre-registro
            </Link>
          </div>
          <ol className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {[
              ['1', 'Selecciona tu forma de ingreso.'],
              ['2', 'Elige carrera y gestión.'],
              ['3', 'Completa tus datos.'],
              ['4', 'Sube tus documentos.'],
              ['5', 'Guarda tu código de pre-registro.'],
            ].map(([numero, texto]) => (
              <li key={numero} className="theme-surface rounded-xl border p-4 shadow-sm">
                <span className="theme-accent inline-flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold">
                  {numero}
                </span>
                <p className="mt-3 text-sm font-semibold text-slate-800">{texto}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="oferta" className="mx-auto max-w-6xl scroll-mt-24 px-4 py-12 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-2xl font-bold text-slate-800 sm:text-3xl">Oferta Académica</h2>
            <p className="mt-2 text-sm text-slate-600">
              Carreras activas disponibles para el Ingreso Libre Planificado.
            </p>
          </div>
          <Link to="/oferta" className="inline-flex min-h-11 items-center text-sm font-medium text-blue-700 hover:underline">
            Ver oferta completa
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
          <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2">
            <ColumnaCarreras titulo="Semestralizadas" carreras={semestralizadas} />
            <ColumnaCarreras titulo="Anualizadas" carreras={anualizadas} />
          </div>
        )}
      </section>

      <section className="bg-slate-100 py-12">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <h2 className="text-2xl font-bold text-slate-800 sm:text-3xl">Requisitos</h2>
          <p className="mt-2 text-sm text-slate-600">
            Documentos base que deberá presentar durante el proceso de admisión.
          </p>

          {cargando ? (
            <p className="mt-8 text-center text-slate-500">Cargando requisitos…</p>
          ) : requisitos.length ? (
            <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {requisitos.map((requisito) => (
                <div
                  key={requisito.id_requisito}
                  className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <h3 className="min-w-0 text-sm font-semibold text-slate-800">{requisito.nombre}</h3>
                    <span className="shrink-0 rounded-full bg-red-50 px-2 py-0.5 text-xs font-medium text-red-700">
                      {requisito.obligatorio ? 'Obligatorio' : 'Opcional'}
                    </span>
                  </div>
                  {requisito.descripcion && (
                    <p className="mt-2 text-sm text-slate-600">{requisito.descripcion}</p>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-6 rounded-xl bg-white p-6 text-center text-slate-500 shadow-sm">
              No hay requisitos publicados en este momento.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
