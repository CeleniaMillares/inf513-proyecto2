const ESTILOS_ESTADO = {
  PRE_REGISTRADO: {
    clase: 'bg-blue-100 text-blue-800',
    etiqueta: 'En revisión',
  },
  OBSERVADO: {
    clase: 'bg-rose-100 text-rose-800',
    etiqueta: 'Observado',
  },
  APROBADO: {
    clase: 'bg-emerald-100 text-emerald-800',
    etiqueta: 'Documentos Aprobados',
  },
  LISTO_REGISTRO: {
    clase: 'bg-green-100 text-green-800',
    etiqueta: 'Listo para Registro',
  },
  RECIBIDO: {
    clase: 'bg-blue-100 text-blue-800',
    etiqueta: 'Recibido',
  },
  VALIDADO: {
    clase: 'bg-emerald-100 text-emerald-800',
    etiqueta: 'Validado',
  },
  PENDIENTE: {
    clase: 'bg-amber-100 text-amber-800',
    etiqueta: 'Pendiente',
  },
  PRESTADO: {
    clase: 'bg-amber-100 text-amber-800',
    etiqueta: 'Prestado',
  },
  EN_ARCHIVO: {
    clase: 'bg-green-100 text-green-700',
    etiqueta: 'En archivo',
  },
  DEVUELTO: {
    clase: 'bg-slate-200 text-slate-700',
    etiqueta: 'Devuelto',
  },
  PAGADA: {
    clase: 'bg-emerald-100 text-emerald-800',
    etiqueta: 'Pagada',
  },
  ANULADA: {
    clase: 'bg-slate-200 text-slate-700',
    etiqueta: 'Anulada',
  },
};

const TAMANOS = {
  sm: 'px-2.5 py-0.5 text-[11px]',
  md: 'px-3 py-1 text-xs',
};

export default function EstadoBadge({
  estado,
  label,
  size = 'sm',
  className = '',
}) {
  const clave = String(estado ?? '').trim().toUpperCase();
  const config = ESTILOS_ESTADO[clave] ?? {
    clase: 'bg-slate-100 text-slate-700',
    etiqueta: clave || 'Sin estado',
  };
  const claseTamano = TAMANOS[size] ?? TAMANOS.sm;

  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full font-semibold transition-colors duration-200 ${claseTamano} ${config.clase} ${className}`.trim()}
    >
      {label ?? config.etiqueta}
    </span>
  );
}
