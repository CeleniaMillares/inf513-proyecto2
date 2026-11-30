import { useTheme } from '../../context/ThemeContext';

const TEMAS = ['Aspirante', 'Administrativo', 'Institucional'];

export default function ThemeSwitcher() {
  const {
    tema,
    setTema,
    modo,
    alternarModo,
    tamanoFuente,
    aumentarFuente,
    disminuirFuente,
    restablecer,
    altoContraste,
    setAltoContraste,
  } = useTheme();

  return (
    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
      <label className="flex items-center gap-1">
        Tema
        <select
          value={tema}
          onChange={(evento) => setTema(evento.target.value)}
          className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
          aria-label="Tema visual"
        >
          {TEMAS.map((opcion) => (
            <option key={opcion} value={opcion}>
              {opcion}
            </option>
          ))}
        </select>
      </label>

      <button
        type="button"
        onClick={alternarModo}
        className="rounded border border-slate-300 bg-white px-2 py-1 hover:bg-slate-100"
        aria-label="Cambiar modo día o noche"
      >
        {modo === 'DIA' ? 'Modo noche' : 'Modo día'}
      </button>

      <button
        type="button"
        onClick={disminuirFuente}
        className="rounded border border-slate-300 bg-white px-2 py-1 hover:bg-slate-100"
        aria-label="Disminuir tamaño de fuente"
      >
        A-
      </button>
      <span className="min-w-16 text-center font-medium">{tamanoFuente}</span>
      <button
        type="button"
        onClick={aumentarFuente}
        className="rounded border border-slate-300 bg-white px-2 py-1 hover:bg-slate-100"
        aria-label="Aumentar tamaño de fuente"
      >
        A+
      </button>

      <button
        type="button"
        onClick={() => setAltoContraste(!altoContraste)}
        className="rounded border border-slate-300 bg-white px-2 py-1 hover:bg-slate-100"
        aria-pressed={altoContraste}
      >
        Alto contraste: {altoContraste ? 'Sí' : 'No'}
      </button>

      <button
        type="button"
        onClick={restablecer}
        className="rounded border border-slate-300 bg-white px-2 py-1 hover:bg-slate-100"
      >
        Reset
      </button>
    </div>
  );
}
