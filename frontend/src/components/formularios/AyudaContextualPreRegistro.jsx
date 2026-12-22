import { useId, useState } from 'react';

export const PREGUNTAS_AYUDA_PREREGISTRO = [
  {
    id: 'ci',
    pregunta: '¿Qué es el número de carnet de identidad?',
    respuesta: 'Número de carnet de identidad. Ingresa el número sin extensiones ni puntos.',
    pasos: [3, 4],
  },
  {
    id: 'gestion',
    pregunta: '¿Qué significa gestión académica?',
    respuesta:
      'Es el periodo en el que iniciarás tus estudios (ej. 1/2027 = primer semestre de 2027).',
    pasos: [2],
  },
  {
    id: 'documentos',
    pregunta: '¿Qué documentos debo subir?',
    respuesta:
      'Revisa la lista de requisitos en el Paso 7. Cada uno indica si es obligatorio y el formato permitido.',
    pasos: [2, 7],
  },
  {
    id: 'sin_documento',
    pregunta: '¿Qué hago si no tengo un documento?',
    respuesta:
      'Puedes continuar y adjuntarlo después en ventanilla, o consultar con la FICH.',
    pasos: [7],
  },
  {
    id: 'consulta',
    pregunta: '¿Cómo consulto mi trámite?',
    respuesta:
      "Con tu número de carnet de identidad y código de pre-registro en la sección 'Consulta Estado'.",
    pasos: [1, 2, 3, 4, 5, 6, 7],
  },
];

export function TooltipAyudaInline({ pregunta, respuesta, className = '' }) {
  const [abierto, setAbierto] = useState(false);
  const idPanel = useId();

  return (
    <div className={`inline-block max-w-full ${className}`}>
      <button
        type="button"
        aria-expanded={abierto}
        aria-controls={idPanel}
        onClick={() => setAbierto((actual) => !actual)}
        className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-800 transition hover:bg-blue-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
      >
        <span
          aria-hidden="true"
          className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-blue-700 text-[10px] font-bold text-white"
        >
          ?
        </span>
        <span>{pregunta}</span>
      </button>
      {abierto && (
        <div
          id={idPanel}
          role="note"
          className="mt-1.5 max-w-md rounded-lg border border-blue-200 bg-white p-2.5 text-xs leading-relaxed text-slate-700 shadow-xs"
        >
          {respuesta}
        </div>
      )}
    </div>
  );
}

export function PanelAyudaContextual({ pasoActual = 1 }) {
  const [abierto, setAbierto] = useState(false);
  const idContenido = useId();

  return (
    <section
      aria-label="Ayuda contextual del pre-registro"
      className="mt-6 rounded-xl border border-slate-200 bg-slate-50/80"
    >
      <button
        type="button"
        aria-expanded={abierto}
        aria-controls={idContenido}
        onClick={() => setAbierto((actual) => !actual)}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-sm font-semibold text-slate-800 transition hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
      >
        <span className="inline-flex items-center gap-2">
          <span
            aria-hidden="true"
            className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-blue-700 text-xs font-bold text-white"
          >
            ?
          </span>
          ¿Necesitas ayuda? Ver preguntas frecuentes
        </span>
        <span aria-hidden="true" className="text-xs font-semibold text-slate-500">
          {abierto ? 'Ocultar ▲' : 'Mostrar ▼'}
        </span>
      </button>

      {abierto && (
        <div id={idContenido} className="space-y-2 border-t border-slate-200 p-4">
          {PREGUNTAS_AYUDA_PREREGISTRO.map((item) => {
            const relevante = item.pasos.includes(pasoActual);
            return (
              <div
                key={item.id}
                className={`rounded-lg border p-3 text-xs leading-relaxed ${
                  relevante
                    ? 'border-blue-200 bg-blue-50/60 text-slate-800'
                    : 'border-slate-200 bg-white text-slate-700'
                }`}
              >
                <p className="font-semibold text-slate-900">
                  {item.pregunta}
                  {relevante && (
                    <span className="ml-2 inline-flex rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-semibold text-blue-800">
                      Útil en este paso
                    </span>
                  )}
                </p>
                <p className="mt-1">{item.respuesta}</p>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
