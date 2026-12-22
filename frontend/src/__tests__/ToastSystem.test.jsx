import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import ToastContainer from '../components/ui/ToastContainer';
import {
  DEFAULT_DURATION_MS,
  EXIT_ANIMATION_MS,
  ToastProvider,
  useToast,
} from '../context/ToastContext';

function DisparadorDirecto() {
  const toast = useToast();
  return (
    <div>
      <button type="button" onClick={() => toast.success('Expediente recibido')}>
        Exito
      </button>
      <button type="button" onClick={() => toast.error('Ocurrió un error')}>
        Error
      </button>
      <button type="button" onClick={() => toast.warning('Revisar datos')}>
        Alerta
      </button>
      <button type="button" onClick={() => toast.info('Información útil')}>
        Info
      </button>
      <button type="button" onClick={() => toast.success('Rápido', 1000)}>
        Corto
      </button>
      <button
        type="button"
        onClick={() => {
          toast.info('Toast 1');
          toast.info('Toast 2');
          toast.info('Toast 3');
          toast.info('Toast 4');
          toast.info('Toast 5');
        }}
      >
        Emitir cinco
      </button>
    </div>
  );
}

function DisparadorDestructurado() {
  const { toast } = useToast();
  return (
    <button type="button" onClick={() => toast.success('Desde destructuring')}>
      Destructurado
    </button>
  );
}

function renderConToast(children) {
  return render(
    <ToastProvider>
      {children}
      <ToastContainer />
    </ToastProvider>,
  );
}

describe('Sistema de toasts (Fase 1)', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('renderiza los 4 tipos con colores semánticos, roles y aria-live polite', () => {
    const { container } = renderConToast(<DisparadorDirecto />);
    const liveRegion = container.querySelector('[aria-live="polite"]');
    expect(liveRegion).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Exito' }));
    fireEvent.click(screen.getByRole('button', { name: 'Error' }));
    fireEvent.click(screen.getByRole('button', { name: 'Alerta' }));
    fireEvent.click(screen.getByRole('button', { name: 'Info' }));

    const ok = screen.getByText('Expediente recibido').closest('[role="status"]');
    const err = screen.getByText('Ocurrió un error').closest('[role="alert"]');
    const warn = screen.getByText('Revisar datos').closest('[role="alert"]');
    const info = screen.getByText('Información útil').closest('[role="status"]');

    expect(ok).toHaveClass('bg-emerald-600');
    expect(err).toHaveClass('bg-red-600');
    expect(warn).toHaveClass('bg-amber-600');
    expect(info).toHaveClass('bg-blue-600');
  });

  it('cierra un toast manualmente aplicando toast-exit antes de eliminarlo', () => {
    vi.useFakeTimers();
    renderConToast(<DisparadorDirecto />);

    fireEvent.click(screen.getByRole('button', { name: 'Exito' }));
    const toastEl = screen.getByText('Expediente recibido').closest('[role="status"]');
    expect(toastEl).toHaveClass('toast-enter');

    fireEvent.click(screen.getByRole('button', { name: 'Cerrar notificación' }));
    expect(toastEl).toHaveClass('toast-exit');

    act(() => {
      vi.advanceTimersByTime(EXIT_ANIMATION_MS);
    });
    expect(screen.queryByText('Expediente recibido')).not.toBeInTheDocument();
  });

  it('desaparece automáticamente a los 4 segundos por defecto y respeta duración personalizada', () => {
    vi.useFakeTimers();
    renderConToast(<DisparadorDirecto />);

    fireEvent.click(screen.getByRole('button', { name: 'Exito' }));
    fireEvent.click(screen.getByRole('button', { name: 'Corto' }));

    expect(screen.getByText('Expediente recibido')).toBeInTheDocument();
    expect(screen.getByText('Rápido')).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(screen.queryByText('Rápido')).not.toBeInTheDocument();
    expect(screen.getByText('Expediente recibido')).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(DEFAULT_DURATION_MS - 1000);
    });
    expect(screen.queryByText('Expediente recibido')).not.toBeInTheDocument();
  });

  it('mantiene un máximo de 4 toasts simultáneos eliminando el más antiguo', () => {
    renderConToast(<DisparadorDirecto />);

    fireEvent.click(screen.getByRole('button', { name: 'Emitir cinco' }));

    expect(screen.queryByText('Toast 1')).not.toBeInTheDocument();
    expect(screen.getByText('Toast 2')).toBeInTheDocument();
    expect(screen.getByText('Toast 3')).toBeInTheDocument();
    expect(screen.getByText('Toast 4')).toBeInTheDocument();
    expect(screen.getByText('Toast 5')).toBeInTheDocument();
  });

  it('funciona tanto con uso directo como con destructuring { toast } y no falla fuera del Provider', () => {
    renderConToast(<DisparadorDestructurado />);
    fireEvent.click(screen.getByRole('button', { name: 'Destructurado' }));
    expect(screen.getByText('Desde destructuring')).toBeInTheDocument();

    render(<DisparadorDirecto />);
    expect(() => {
      fireEvent.click(screen.getAllByRole('button', { name: 'Exito' })[0]);
    }).not.toThrow();
  });
});
