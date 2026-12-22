import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import Login from '../pages/auth/Login';
import ToastContainer from '../components/ui/ToastContainer';
import { ToastProvider } from '../context/ToastContext';

const mockLogin = vi.fn();
const mockIsAuthenticated = vi.fn(() => false);
const mockRutaInicialAdmin = vi.fn(() => '/admin');

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    login: mockLogin,
    isAuthenticated: mockIsAuthenticated,
    rutaInicialAdmin: mockRutaInicialAdmin,
  }),
  resolverRutaInicial: () => '/admin',
}));

describe('Login', () => {
  beforeEach(() => {
    mockLogin.mockReset();
    mockIsAuthenticated.mockReturnValue(false);
  });

  it('muestra error de validación en español cuando se envía vacío', async () => {
    const user = userEvent.setup();

    render(
      <ToastProvider>
        <MemoryRouter>
          <Login />
          <ToastContainer />
        </MemoryRouter>
      </ToastProvider>
    );

    await user.click(screen.getByRole('button', { name: /Ingresar/i }));
    expect(await screen.findByText('Todos los campos son obligatorios.')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveClass('bg-red-600');
    expect(mockLogin).not.toHaveBeenCalled();
  });

  it('muestra el mensaje de error devuelto por la API cuando fallan las credenciales', async () => {
    const user = userEvent.setup();
    mockLogin.mockRejectedValueOnce({
      response: {
        status: 401,
        data: { mensaje: 'Credenciales inválidas.' },
      },
    });

    render(
      <ToastProvider>
        <MemoryRouter>
          <Login />
          <ToastContainer />
        </MemoryRouter>
      </ToastProvider>
    );

    await user.type(screen.getByLabelText('CI'), '12345678');
    await user.type(screen.getByLabelText('Contraseña'), 'clave-erronea');
    await user.click(screen.getByRole('button', { name: /Ingresar/i }));

    expect(await screen.findByText('Credenciales inválidas.')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveClass('bg-red-600');
  });
});
