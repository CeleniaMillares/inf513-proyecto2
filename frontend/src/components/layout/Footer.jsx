import { useEffect, useState } from 'react';
import { getTotalVisitas } from '../../services/visitaService';

export default function Footer() {
  const [total, setTotal] = useState(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let activo = true;

    getTotalVisitas()
      .then((valor) => {
        if (activo) setTotal(valor);
      })
      .catch(() => {
        if (activo) setError(true);
      });

    return () => {
      activo = false;
    };
  }, []);

  return (
    <footer className="theme-surface flex flex-wrap items-center justify-between gap-2 border-t px-4 py-3 text-center text-xs sm:px-6 sm:text-left">
      <span>Sistema de Admisión y Registro · UAGRM FICH</span>
      <span aria-live="polite">
        {error
          ? 'Contador de visitas no disponible'
          : total === null
            ? 'Cargando visitas…'
            : `Visitas: ${total}`}
      </span>
    </footer>
  );
}
