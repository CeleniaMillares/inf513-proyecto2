const VARIANTES = {
  primario: 'bg-blue-600 text-white hover:bg-blue-700 focus-visible:outline-blue-600',
  exito: 'bg-green-600 text-white hover:bg-green-700 focus-visible:outline-green-600',
  peligro: 'bg-rose-600 text-white hover:bg-rose-700 focus-visible:outline-rose-600',
  secundario:
    'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 focus-visible:outline-slate-400',
};

const TAMANOS = {
  sm: 'min-h-9 px-3 py-1.5 text-xs',
  md: 'min-h-11 px-4 py-2 text-sm',
  lg: 'min-h-12 px-5 py-2.5 text-base',
};

export default function Boton({
  variant = 'primario',
  size = 'md',
  type = 'button',
  className = '',
  children,
  ...props
}) {
  const claseVariante = VARIANTES[variant] ?? VARIANTES.primario;
  const claseTamano = TAMANOS[size] ?? TAMANOS.md;

  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center rounded-md font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-60 ${claseVariante} ${claseTamano} ${className}`.trim()}
      {...props}
    >
      {children}
    </button>
  );
}
