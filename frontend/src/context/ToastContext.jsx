import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

const DEFAULT_DURATION_MS = 4000;
const MAX_TOASTS = 4;
const EXIT_ANIMATION_MS = 180;

const noop = () => {};
const NOOP_API = {
  success: noop,
  error: noop,
  info: noop,
  warning: noop,
  dismiss: noop,
  clearAll: noop,
};
const FALLBACK_ACTIONS = {
  ...NOOP_API,
  toast: NOOP_API,
};

const ToastActionsContext = createContext(null);
const ToastStateContext = createContext([]);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const counterRef = useRef(0);
  const autoTimersRef = useRef(new Map());
  const exitTimersRef = useRef(new Map());
  const closingIdsRef = useRef(new Set());

  const clearTimersFor = useCallback((id) => {
    const autoTimer = autoTimersRef.current.get(id);
    if (autoTimer !== undefined) {
      clearTimeout(autoTimer);
      autoTimersRef.current.delete(id);
    }
    const exitTimer = exitTimersRef.current.get(id);
    if (exitTimer !== undefined) {
      clearTimeout(exitTimer);
      exitTimersRef.current.delete(id);
    }
  }, []);

  const removeImmediately = useCallback(
    (id) => {
      clearTimersFor(id);
      closingIdsRef.current.delete(id);
      setToasts((prev) => prev.filter((item) => item.id !== id));
    },
    [clearTimersFor],
  );

  const dismiss = useCallback(
    (id) => {
      if (!id || closingIdsRef.current.has(id)) return;
      closingIdsRef.current.add(id);
      clearTimersFor(id);
      setToasts((prev) =>
        prev.map((item) => (item.id === id ? { ...item, saliendo: true } : item)),
      );
      const exitTimer = setTimeout(() => {
        removeImmediately(id);
      }, EXIT_ANIMATION_MS);
      exitTimersRef.current.set(id, exitTimer);
    },
    [clearTimersFor, removeImmediately],
  );

  const clearAll = useCallback(() => {
    autoTimersRef.current.forEach((timer) => clearTimeout(timer));
    autoTimersRef.current.clear();
    exitTimersRef.current.forEach((timer) => clearTimeout(timer));
    exitTimersRef.current.clear();
    closingIdsRef.current.clear();
    setToasts([]);
  }, []);

  const addToast = useCallback(
    (tipo, mensaje, duracion = DEFAULT_DURATION_MS) => {
      const texto = String(mensaje ?? '').trim();
      if (!texto) return null;

      counterRef.current += 1;
      const id = `toast-${Date.now()}-${counterRef.current}`;
      const duracionFinal = typeof duracion === 'number' ? duracion : DEFAULT_DURATION_MS;

      setToasts((prev) => {
        const next = [
          ...prev,
          { id, tipo, mensaje: texto, duracion: duracionFinal, saliendo: false },
        ];
        if (next.length <= MAX_TOASTS) return next;
        const evicted = next.slice(0, next.length - MAX_TOASTS);
        evicted.forEach((item) => {
          clearTimersFor(item.id);
          closingIdsRef.current.delete(item.id);
        });
        return next.slice(next.length - MAX_TOASTS);
      });

      if (duracionFinal > 0) {
        const exitDelay = Math.max(0, duracionFinal - EXIT_ANIMATION_MS);
        const autoTimer = setTimeout(() => {
          autoTimersRef.current.delete(id);
          closingIdsRef.current.add(id);
          setToasts((prev) =>
            prev.map((item) => (item.id === id ? { ...item, saliendo: true } : item)),
          );
        }, exitDelay);
        autoTimersRef.current.set(id, autoTimer);

        const exitTimer = setTimeout(() => {
          removeImmediately(id);
        }, duracionFinal);
        exitTimersRef.current.set(id, exitTimer);
      }

      return id;
    },
    [clearTimersFor, removeImmediately],
  );

  useEffect(() => {
    const autoTimers = autoTimersRef.current;
    const exitTimers = exitTimersRef.current;
    const closingIds = closingIdsRef.current;
    return () => {
      autoTimers.forEach((timer) => clearTimeout(timer));
      autoTimers.clear();
      exitTimers.forEach((timer) => clearTimeout(timer));
      exitTimers.clear();
      closingIds.clear();
    };
  }, []);

  const actions = useMemo(() => {
    const api = {
      success: (mensaje, duracion) => addToast('success', mensaje, duracion),
      error: (mensaje, duracion) => addToast('error', mensaje, duracion),
      info: (mensaje, duracion) => addToast('info', mensaje, duracion),
      warning: (mensaje, duracion) => addToast('warning', mensaje, duracion),
      dismiss,
      clearAll,
    };
    return {
      ...api,
      toast: api,
    };
  }, [addToast, clearAll, dismiss]);

  return (
    <ToastActionsContext.Provider value={actions}>
      <ToastStateContext.Provider value={toasts}>
        {children}
      </ToastStateContext.Provider>
    </ToastActionsContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastActionsContext);
  return ctx ?? FALLBACK_ACTIONS;
}

export function useToastState() {
  return useContext(ToastStateContext);
}

export { DEFAULT_DURATION_MS, EXIT_ANIMATION_MS, MAX_TOASTS };
