import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { obtenerOConsultarVisitas } from '../../services/visitaService';
import LogoInstitucional from './LogoInstitucional';

export default function Footer() {
  const { pathname } = useLocation();
  const [datosVisita, setDatosVisita] = useState({
    total: null,
    visitasPagina: null,
    tituloPagina: '',
  });
  const [error, setError] = useState(false);

  useEffect(() => {
    let activo = true;
    const rutaActual = pathname || '/';

    const manejarActualizacion = (evento) => {
      if (!activo || !evento?.detail) return;
      if (evento.detail.pagina === rutaActual) {
        setDatosVisita({
          total: Number(evento.detail.total ?? 0),
          visitasPagina: Number(evento.detail.visitasPagina ?? 0),
          tituloPagina: evento.detail.tituloPagina ?? '',
        });
        setError(false);
      }
    };

    window.addEventListener('fich:visita-actualizada', manejarActualizacion);

    obtenerOConsultarVisitas(rutaActual)
      .then((res) => {
        if (!activo) return;
        setDatosVisita({
          total: Number(res?.total ?? 0),
          visitasPagina: Number(res?.visitasPagina ?? 0),
          tituloPagina: res?.tituloPagina ?? '',
        });
        setError(false);
      })
      .catch(() => {
        if (activo) setError(true);
      });

    return () => {
      activo = false;
      window.removeEventListener('fich:visita-actualizada', manejarActualizacion);
    };
  }, [pathname]);

  return (
    <footer className="theme-surface flex flex-col items-center justify-between gap-3 border-t px-4 py-4 text-center text-xs sm:flex-row sm:px-6 sm:text-left">
      <Link
        to="/"
        className="flex flex-col items-center gap-2 transition hover:opacity-80 sm:flex-row sm:gap-2.5"
        aria-label="Facultad Integral del Chaco (FICH - UAGRM), ir a inicio"
      >
        <LogoInstitucional className="h-8 w-8 shrink-0" />
        <span className="min-w-0">
          <strong className="block break-words text-slate-800 dark:text-slate-100">
            Facultad Integral del Chaco (FICH - UAGRM) — Sistema de Admisión y Registro
          </strong>
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            Camiri · Santa Cruz, Bolivia
          </span>
        </span>
      </Link>

      <div aria-live="polite" className="flex w-full flex-wrap items-center justify-center gap-2 font-medium sm:w-auto sm:justify-end">
        {error ? (
          <span className="text-slate-500">Contador de visitas no disponible</span>
        ) : datosVisita.total === null ? (
          <span className="text-slate-500">Cargando visitas…</span>
        ) : (
          <>
            <span className="rounded-full border border-slate-300 bg-slate-50 px-3 py-1 text-slate-700 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100">
              Visitas a esta página:{' '}
              <strong translate="no" className="notranslate">
                {Number(datosVisita.visitasPagina ?? 0).toLocaleString('es-BO')}
              </strong>
            </span>
            <span className="rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-blue-900 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-200">
              Total del portal:{' '}
              <strong translate="no" className="notranslate">
                {Number(datosVisita.total ?? 0).toLocaleString('es-BO')}
              </strong>
            </span>
          </>
        )}
      </div>
    </footer>
  );
}
