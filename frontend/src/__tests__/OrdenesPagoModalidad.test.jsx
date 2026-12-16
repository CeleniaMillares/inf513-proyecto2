import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import OrdenesPago from '../pages/admin/OrdenesPago';

vi.mock('../components/layout/Sidebar', () => ({
  default: () => <aside data-testid="sidebar-mock" />,
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    hasPermiso: () => true,
  }),
}));

vi.mock('../services/expedienteService', () => ({
  getExpediente: vi.fn().mockResolvedValue({
    id_expediente: 'exp-sis-1',
    codigo_expediente: 'EXP-2027-0001',
    estado: 'APROBADO',
    postulante: { ci: '99990071', nombres: 'MARIA', apellidos: 'MENDOZA' },
    carrera: { codigo: '187', plan: '4', nombre: 'Ingeniería de Sistemas', tipo: 'SEMESTRAL' },
    gestion: { nombre: '1/2027', tipo: 'SEMESTRAL' },
    formulario: { datos_json: { datos_personales: {} } },
  }),
}));

vi.mock('../services/pagoService', () => ({
  anularOrden: vi.fn(),
  buscarExpediente: vi.fn().mockResolvedValue({ expedientes: [] }),
  confirmarPagoOrden: vi.fn(),
  corregirRecibo: vi.fn(),
  generarOrden: vi.fn(),
  getConceptosPago: vi.fn().mockResolvedValue([]),
  getConfiguracionOrdenes: vi.fn().mockResolvedValue({
    SEMESTRALIZADA: {
      label: 'Semestralizada',
      total_etapa1: 300,
      total_etapa2: 270,
      etapa1: [{ nombre: 'Matrícula', monto: 300 }],
      etapa2: [{ nombre: 'Matrícula Universitaria', monto: 80 }],
    },
    ANUALIZADA: { label: 'Anualizada', total_etapa1: 300, total_etapa2: 310, etapa1: [], etapa2: [] },
    MEDICINA: { label: 'Medicina (CUP)', total_etapa1: 700, total_etapa2: 0, etapa1: [], etapa2: [] },
  }),
  getOrdenesPago: vi.fn().mockResolvedValue([]),
  observarRecibo: vi.fn(),
  validarRecibo: vi.fn(),
}));

describe('OrdenesPago — restricción de modalidad por carrera', () => {
  it('muestra la modalidad bloqueada según la carrera del expediente sin select editable', async () => {
    render(
      <MemoryRouter initialEntries={['/admin/pagos?expediente=exp-sis-1']}>
        <OrdenesPago />
      </MemoryRouter>
    );

    expect(await screen.findByText(/Semestralizada \(300,00 Bs\.\)/i)).toBeInTheDocument();
    expect(screen.getByText('Bloqueada')).toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: /Modalidad de Pago Orden 1/i })).not.toBeInTheDocument();
  });
});
