import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ConsultaEstado from '../pages/public/ConsultaEstado';
import Sidebar, { SidebarProvider } from '../components/layout/Sidebar';
import { ThemeProvider } from '../context/ThemeContext';
import { ToastProvider } from '../context/ToastContext';
import ToastContainer from '../components/ui/ToastContainer';
import AppRoutes from '../routes/AppRoutes';

const mockConsultarEstado = vi.fn();
const mockLogout = vi.fn();
const mockUseAuth = vi.fn();

vi.mock('../services/preregistroService', () => ({
  consultarEstado: (...args) => mockConsultarEstado(...args),
  consultarEstadoPorCodigo: vi.fn(),
  corregirObservacionPublica: vi.fn(),
  simularPagoPublico: vi.fn(),
  urlComprobantePublico: (codigo, ci) => `http://127.0.0.1:8001/api/consulta/${codigo}/pdf?ci=${ci}`,
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => mockUseAuth(),
}));

vi.mock('../pages/admin/Dashboard', () => ({
  default: () => <div>Panel Administrativo Mock</div>,
}));

describe('Fase 3 — Consulta Estado, Sidebar y Guardas de sesión', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.matchMedia = vi.fn().mockImplementation((query) => ({
      matches: true,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));
    mockUseAuth.mockReturnValue({
      user: { nombres: 'Admin', apellidos: 'FICH' },
      role: { nombre: 'Encargado' },
      roles: [{ nombre: 'Encargado' }],
      permisos: ['ver_dashboard', 'ver_ventanilla'],
      authLoading: false,
      isAuthenticated: () => true,
      hasPermiso: () => true,
      hasRole: () => true,
      rutaInicialAdmin: () => '/admin',
      logout: mockLogout,
    });
  });

  it('oculta el formulario al consultar y vuelve a mostrarlo vacío con "Consultar otro"', async () => {
    const user = userEvent.setup();
    mockConsultarEstado.mockResolvedValue({
      expediente: {
        codigo_preregistro: 'PRE-2027-0001',
        codigo_expediente: 'EXP-2027-0001',
        estado: 'PRE_REGISTRADO',
        estado_legible: 'En revisión',
      },
      documentos: { validados: [], observados: [], pendientes: [], detalle: [] },
      pagos: { ordenes: [] },
      formulario: { estado: 'PENDIENTE' },
      timeline: [],
    });

    render(
      <MemoryRouter initialEntries={['/consulta']}>
        <ConsultaEstado />
      </MemoryRouter>
    );

    const inputCi = screen.getByPlaceholderText('Ingrese su C.I.');
    const inputCod = screen.getByPlaceholderText('PRE-2027-0001 o EXP-2027-0001');
    await user.type(inputCi, '12345678');
    await user.type(inputCod, 'PRE-2027-0001');
    await user.click(screen.getByRole('button', { name: 'Consultar' }));

    expect((await screen.findAllByText('PRE-2027-0001')).length).toBeGreaterThan(0);
    expect(screen.getByText('Resultado de la consulta de su trámite.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Descargar Comprobante con QR (PDF)' })).toBeInTheDocument();
    expect(screen.queryByPlaceholderText('Ingrese su C.I.')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Consultar otro' }));
    expect(screen.getByPlaceholderText('Ingrese su C.I.')).toHaveValue('');
    expect(screen.getByPlaceholderText('PRE-2027-0001 o EXP-2027-0001')).toHaveValue('');
  });

  it('mantiene el formulario visible si la consulta devuelve error', async () => {
    const user = userEvent.setup();
    mockConsultarEstado.mockRejectedValue({
      response: { data: { mensaje: 'No se encontró el trámite solicitado.' } },
    });

    render(
      <ToastProvider>
        <MemoryRouter initialEntries={['/consulta']}>
          <ConsultaEstado />
          <ToastContainer />
        </MemoryRouter>
      </ToastProvider>
    );

    await user.type(screen.getByPlaceholderText('Ingrese su C.I.'), '99999999');
    await user.type(screen.getByPlaceholderText('PRE-2027-0001 o EXP-2027-0001'), 'PRE-2027-9999');
    await user.click(screen.getByRole('button', { name: 'Consultar' }));

    expect(await screen.findByText('No se encontró el trámite solicitado.')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveClass('bg-red-600');
    expect(screen.getByPlaceholderText('Ingrese su C.I.')).toBeInTheDocument();
  });

  it('botón Cerrar sesión es rojo y pide confirmación antes de cerrar', async () => {
    const user = userEvent.setup();
    const confirmSpy = vi.spyOn(window, 'confirm');
    confirmSpy.mockReturnValueOnce(false).mockReturnValueOnce(true);

    render(
      <ToastProvider>
        <MemoryRouter initialEntries={['/admin']}>
          <SidebarProvider>
            <Sidebar />
          </SidebarProvider>
          <ToastContainer />
        </MemoryRouter>
      </ToastProvider>
    );

    const btnLogout = screen.getByRole('button', { name: /Cerrar sesión/i });
    expect(btnLogout.className).toContain('bg-red-600');

    await user.click(btnLogout);
    expect(confirmSpy).toHaveBeenCalledWith('¿Estás seguro de que deseas cerrar sesión?');
    expect(mockLogout).not.toHaveBeenCalled();

    await user.click(btnLogout);
    await waitFor(() => {
      expect(mockLogout).toHaveBeenCalledTimes(1);
    });
    expect(await screen.findByText('Sesión cerrada correctamente.')).toBeInTheDocument();
    confirmSpy.mockRestore();
  });

  it('redirige "/" a "/admin" y bloquea "/preregistro" con aviso cuando hay sesión iniciada', async () => {
    const { unmount } = render(
      <ThemeProvider>
        <MemoryRouter initialEntries={['/']}>
          <AppRoutes />
        </MemoryRouter>
      </ThemeProvider>
    );
    expect(await screen.findByText('Panel Administrativo Mock')).toBeInTheDocument();
    unmount();

    render(
      <ThemeProvider>
        <MemoryRouter initialEntries={['/preregistro']}>
          <AppRoutes />
        </MemoryRouter>
      </ThemeProvider>
    );
    expect(
      await screen.findByText('Ya tienes sesión iniciada. El Pre-Registro es para postulantes sin sesión.')
    ).toBeInTheDocument();
  });
});
