export const PASOS_PREREGISTRO = [
  {
    numero: 1,
    nombre: 'Forma de ingreso',
    instruccion:
      'Selecciona la forma de ingreso a la universidad. Si tienes dudas, revisa la descripción de cada opción.',
  },
  {
    numero: 2,
    nombre: 'Carrera y gestión',
    instruccion:
      'Elige la carrera que deseas estudiar y la gestión académica (periodo de ingreso). Revisa los requisitos antes de continuar.',
  },
  {
    numero: 3,
    nombre: 'Datos personales',
    instruccion: 'Ingresa tus datos personales tal como aparecen en tu C.I.',
  },
  {
    numero: 4,
    nombre: 'Documento de identidad',
    instruccion: 'Completa los datos de tu documento de identidad y nacimiento.',
  },
  {
    numero: 5,
    nombre: 'Dirección',
    instruccion: 'Ingresa tu dirección actual.',
  },
  {
    numero: 6,
    nombre: 'Unidad educativa',
    instruccion: 'Completa los datos de tu unidad educativa (colegio).',
  },
  {
    numero: 7,
    nombre: 'Documentos y envío',
    instruccion:
      'Sube los documentos requeridos. Revisa el resumen y confirma tu pre-registro.',
  },
];

export default function StepperPreRegistro({ pasoActual = 1, onIrAPaso }) {
  const indiceActual = Math.min(Math.max(Number(pasoActual) || 1, 1), PASOS_PREREGISTRO.length);
  const infoActual = PASOS_PREREGISTRO[indiceActual - 1];
  const porcentaje = Math.round((indiceActual / PASOS_PREREGISTRO.length) * 100);

  const manejarClickPaso = (numero) => {
    if (typeof onIrAPaso === 'function' && numero < indiceActual) {
      onIrAPaso(numero);
    }
  };

  return (
    <div className="mb-6 space-y-3">
      {/* Vista compacta para móvil */}
      <div className="space-y-2.5 md:hidden">
        <div className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-700">
          <span>
            Paso {indiceActual} de {PASOS_PREREGISTRO.length} — {infoActual.nombre}
          </span>
          <span className="shrink-0 text-blue-700">{porcentaje}%</span>
        </div>

        <div
          className="h-2 w-full overflow-hidden rounded-full bg-slate-200"
          role="progressbar"
          aria-label="Progreso del pre-registro"
          aria-valuemin={1}
          aria-valuemax={PASOS_PREREGISTRO.length}
          aria-valuenow={indiceActual}
        >
          <div
            className="h-full rounded-full bg-blue-600 transition-all duration-300"
            style={{ width: `${porcentaje}%` }}
          />
        </div>

        <ol aria-label="Indicador de pasos" className="grid grid-cols-7 gap-1.5">
          {PASOS_PREREGISTRO.map((item) => {
            const completado = item.numero < indiceActual;
            const activo = item.numero === indiceActual;

            const contenido = (
              <span
                className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold transition ${
                  completado
                    ? 'bg-emerald-600 text-white'
                    : activo
                      ? 'bg-blue-600 text-white ring-2 ring-blue-200'
                      : 'bg-slate-100 text-slate-500 ring-1 ring-slate-200'
                }`}
              >
                {completado ? (
                  <span aria-hidden="true">✓</span>
                ) : (
                  item.numero
                )}
              </span>
            );

            return (
              <li key={item.numero} className="flex justify-center">
                {completado && onIrAPaso ? (
                  <button
                    type="button"
                    onClick={() => manejarClickPaso(item.numero)}
                    title={`Volver al Paso ${item.numero}: ${item.nombre}`}
                    aria-label={`Volver al Paso ${item.numero}: ${item.nombre} (completado)`}
                    className="rounded-full focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    {contenido}
                  </button>
                ) : (
                  <span
                    aria-current={activo ? 'step' : undefined}
                    aria-label={`Paso ${item.numero}: ${item.nombre}${activo ? ' (actual)' : ' (pendiente)'}`}
                  >
                    {contenido}
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      </div>

      {/* Vista completa para escritorio */}
      <nav aria-label="Pasos del pre-registro" className="hidden md:block">
        <ol className="grid grid-cols-7 gap-2">
          {PASOS_PREREGISTRO.map((item, idx) => {
            const completado = item.numero < indiceActual;
            const activo = item.numero === indiceActual;
            const hayLineaDer = idx < PASOS_PREREGISTRO.length - 1;

            const indicador = (
              <div className="flex w-full flex-col items-center text-center">
                <div className="relative flex w-full items-center justify-center">
                  {idx > 0 && (
                    <span
                      aria-hidden="true"
                      className={`absolute right-1/2 left-0 top-1/2 h-0.5 -translate-y-1/2 ${
                        item.numero <= indiceActual ? 'bg-blue-500' : 'bg-slate-200'
                      }`}
                    />
                  )}
                  {hayLineaDer && (
                    <span
                      aria-hidden="true"
                      className={`absolute right-0 left-1/2 top-1/2 h-0.5 -translate-y-1/2 ${
                        item.numero < indiceActual ? 'bg-blue-500' : 'bg-slate-200'
                      }`}
                    />
                  )}
                  <span
                    className={`relative z-10 flex h-9 w-9 items-center justify-center rounded-full text-sm font-bold transition ${
                      completado
                        ? 'bg-emerald-600 text-white shadow-xs group-hover:bg-emerald-700'
                        : activo
                          ? 'bg-blue-600 text-white shadow-sm ring-4 ring-blue-100'
                          : 'bg-slate-100 text-slate-500 ring-1 ring-slate-300'
                    }`}
                  >
                    {completado ? <span aria-hidden="true">✓</span> : item.numero}
                  </span>
                </div>
                <span
                  className={`mt-2 text-xs leading-tight ${
                    activo
                      ? 'font-bold text-blue-800'
                      : completado
                        ? 'font-semibold text-emerald-800 group-hover:underline'
                        : 'font-medium text-slate-500'
                  }`}
                >
                  {item.nombre}
                </span>
              </div>
            );

            return (
              <li key={item.numero} className="min-w-0">
                {completado && onIrAPaso ? (
                  <button
                    type="button"
                    onClick={() => manejarClickPaso(item.numero)}
                    aria-label={`Volver al Paso ${item.numero}: ${item.nombre} (completado)`}
                    className="group w-full rounded-lg py-1 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    {indicador}
                  </button>
                ) : (
                  <div
                    aria-current={activo ? 'step' : undefined}
                    className="py-1"
                  >
                    {indicador}
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      </nav>

      {/* Instrucción contextual del paso actual */}
      <div
        role="note"
        aria-label={`Instrucciones del paso ${indiceActual}`}
        className="rounded-lg border border-blue-200 bg-blue-50/80 px-4 py-3 text-sm text-blue-950"
      >
        <p className="font-semibold text-blue-900">
          Paso {indiceActual}: {infoActual.nombre}
        </p>
        <p className="mt-0.5 text-xs leading-relaxed text-blue-900/90 sm:text-sm">
          {infoActual.instruccion}
        </p>
      </div>
    </div>
  );
}
