import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

const ThemeContext = createContext(null);

function valorInicial(clave, porDefecto) {
  return localStorage.getItem(clave) ?? porDefecto;
}

export function ThemeProvider({ children }) {
  const [tema, setTema] = useState(() => valorInicial('tema', 'Institucional'));
  const [modo, setModo] = useState(() => valorInicial('modo', 'DIA'));
  const [tamanoFuente, setTamanoFuente] = useState(() => valorInicial('tamanoFuente', 'MEDIO'));
  const [altoContraste, setAltoContraste] = useState(
    () => valorInicial('altoContraste', 'false') === 'true'
  );

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = tema;
    root.dataset.mode = modo;
    root.dataset.fontSize = tamanoFuente;
    root.dataset.contraste = String(altoContraste);

    localStorage.setItem('tema', tema);
    localStorage.setItem('modo', modo);
    localStorage.setItem('tamanoFuente', tamanoFuente);
    localStorage.setItem('altoContraste', String(altoContraste));
  }, [tema, modo, tamanoFuente, altoContraste]);

  const alternarModo = useCallback(
    () => setModo((actual) => (actual === 'DIA' ? 'NOCHE' : 'DIA')),
    []
  );

  const aumentarFuente = useCallback(
    () =>
      setTamanoFuente((actual) => {
        if (actual === 'PEQUEÑO') return 'MEDIO';
        if (actual === 'MEDIO') return 'GRANDE';
        return 'GRANDE';
      }),
    []
  );

  const disminuirFuente = useCallback(
    () =>
      setTamanoFuente((actual) => {
        if (actual === 'GRANDE') return 'MEDIO';
        if (actual === 'MEDIO') return 'PEQUEÑO';
        return 'PEQUEÑO';
      }),
    []
  );

  const restablecer = useCallback(() => {
    setTema('Institucional');
    setModo('DIA');
    setTamanoFuente('MEDIO');
    setAltoContraste(false);
  }, []);

  const value = useMemo(
    () => ({
      tema,
      setTema,
      modo,
      setModo,
      alternarModo,
      tamanoFuente,
      setTamanoFuente,
      aumentarFuente,
      disminuirFuente,
      altoContraste,
      setAltoContraste,
      restablecer,
    }),
    [
      tema,
      modo,
      tamanoFuente,
      altoContraste,
      alternarModo,
      aumentarFuente,
      disminuirFuente,
      restablecer,
    ]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme debe usarse dentro de un ThemeProvider.');
  }
  return context;
}
