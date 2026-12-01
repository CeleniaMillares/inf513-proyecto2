import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

const ThemeContext = createContext(null);
const TEMAS_VALIDOS = ['adultos', 'jovenes', 'ninos'];
const MODOS_PREFERENCIA_VALIDOS = ['light', 'dark', 'auto'];
const ESCALAS_VALIDAS = Array.from({ length: 8 }, (_, index) => 90 + index * 5);

export function calcularModoPorHorario(fecha = new Date()) {
  const minutos = fecha.getHours() * 60 + fecha.getMinutes();
  // Noche automática entre las 18:30 (1110 min) y las 06:30 (390 min)
  return minutos >= 18 * 60 + 30 || minutos < 6 * 60 + 30 ? 'dark' : 'light';
}

function temaInicial() {
  const guardado = localStorage.getItem('tema');
  const legado = {
    Institucional: 'adultos',
    institucional: 'adultos',
    Administrativo: 'adultos',
    executive: 'jovenes',
    Aspirante: 'ninos',
    emerald: 'ninos',
  };
  const tema = legado[guardado] ?? guardado;
  return TEMAS_VALIDOS.includes(tema) ? tema : 'adultos';
}

function modoPreferenciaInicial() {
  const guardado = localStorage.getItem('modo');
  if (guardado === 'NOCHE' || guardado === 'dark') return 'dark';
  if (guardado === 'AUTO' || guardado === 'auto') return 'auto';
  return 'light';
}

function escalaInicial() {
  const guardado = localStorage.getItem('tamanoFuente');
  const legado = { PEQUEÑO: 90, 'PEQUEÃ‘O': 90, MEDIO: 100, GRANDE: 125 };
  const escala = Number(legado[guardado] ?? guardado ?? 100);
  if (!Number.isFinite(escala)) return 100;
  const clamped = Math.min(125, Math.max(90, Math.round(escala / 5) * 5));
  return ESCALAS_VALIDAS.includes(clamped) ? clamped : 100;
}

export function ThemeProvider({ children }) {
  const [tema, setTema] = useState(temaInicial);
  const [modoPreferencia, setModoPreferenciaState] = useState(modoPreferenciaInicial);
  const [modoHorario, setModoHorario] = useState(() => calcularModoPorHorario());
  const [tamanoFuente, setTamanoFuente] = useState(escalaInicial);
  const [altoContraste, setAltoContraste] = useState(
    () => localStorage.getItem('altoContraste') === 'true'
  );

  useEffect(() => {
    if (modoPreferencia !== 'auto') return undefined;
    setModoHorario(calcularModoPorHorario());
    const intervalo = setInterval(() => {
      setModoHorario(calcularModoPorHorario());
    }, 60000);
    return () => clearInterval(intervalo);
  }, [modoPreferencia]);

  const modo = modoPreferencia === 'auto' ? modoHorario : modoPreferencia;

  const setModoPreferencia = useCallback((nuevoModo) => {
    const limpio = MODOS_PREFERENCIA_VALIDOS.includes(nuevoModo) ? nuevoModo : 'light';
    setModoPreferenciaState(limpio);
    if (limpio === 'auto') {
      setModoHorario(calcularModoPorHorario());
    }
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = tema;
    root.dataset.mode = modo;
    root.dataset.modePreference = modoPreferencia;
    root.dataset.contraste = String(altoContraste);
    root.classList.toggle('dark', modo === 'dark');
    root.style.setProperty('--font-scale', `${tamanoFuente}%`);
    root.style.fontSize = `${tamanoFuente}%`;

    localStorage.setItem('tema', tema);
    localStorage.setItem('modo', modoPreferencia);
    localStorage.setItem('tamanoFuente', String(tamanoFuente));
    localStorage.setItem('altoContraste', String(altoContraste));
  }, [tema, modo, modoPreferencia, tamanoFuente, altoContraste]);

  const alternarModo = useCallback(() => {
    setModoPreferenciaState((actual) => {
      if (actual === 'light') return 'dark';
      if (actual === 'dark') {
        setModoHorario(calcularModoPorHorario());
        return 'auto';
      }
      return 'light';
    });
  }, []);

  const aumentarFuente = useCallback(
    () => setTamanoFuente((actual) => Math.min(125, actual + 5)),
    []
  );
  const disminuirFuente = useCallback(
    () => setTamanoFuente((actual) => Math.max(90, actual - 5)),
    []
  );
  const restablecerFuente = useCallback(() => setTamanoFuente(100), []);
  const restablecer = useCallback(() => {
    setTema('adultos');
    setModoPreferenciaState('light');
    setTamanoFuente(100);
    setAltoContraste(false);
  }, []);

  const value = useMemo(
    () => ({
      tema,
      setTema,
      modo,
      modoPreferencia,
      setModoPreferencia,
      alternarModo,
      tamanoFuente,
      setTamanoFuente,
      aumentarFuente,
      disminuirFuente,
      restablecerFuente,
      altoContraste,
      setAltoContraste,
      restablecer,
    }),
    [
      tema,
      modo,
      modoPreferencia,
      setModoPreferencia,
      alternarModo,
      tamanoFuente,
      altoContraste,
      aumentarFuente,
      disminuirFuente,
      restablecerFuente,
      restablecer,
    ]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme debe usarse dentro de ThemeProvider.');
  }
  return context;
}
