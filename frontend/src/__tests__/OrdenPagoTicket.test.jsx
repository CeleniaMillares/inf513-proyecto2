import { render, screen } from '@testing-library/react';
import OrdenPagoTicket from '../components/pagos/OrdenPagoTicket';

describe('OrdenPagoTicket', () => {
  it('oculta N° DE REGISTRO en Etapa 1 y muestra código - plan', () => {
    const orden1 = {
      numero_orden: 'ORD-2027-001',
      etapa_orden: 1,
      modalidad_pago: 'SEMESTRALIZADA',
      monto_total: 300,
      conceptos: [{ id_concepto: 'c1', nombre: 'Matrícula', pivot: { monto: 300 } }],
      expediente: {
        codigo_expediente: 'EXP-2027-0001',
        postulante: { nombres: 'MARIA', apellidos: 'MENDOZA', ci: '77100001' },
        carrera: { codigo: '187', plan: '4', nombre: 'Ingeniería de Sistemas', tipo: 'SEMESTRAL' },
        gestion: { nombre: '1/2027', tipo: 'SEMESTRAL' },
      },
    };

    render(<OrdenPagoTicket orden={orden1} />);

    expect(screen.queryByText(/N° DE REGISTRO/i)).not.toBeInTheDocument();
    expect(screen.getByText('187 - 4')).toBeInTheDocument();
    expect(screen.getAllByText(/INGENIERÍA DE SISTEMAS/i).length).toBeGreaterThanOrEqual(1);
  });

  it('muestra gestión completa 1/2027 en Etapa 2 y casilla vacía sin prefijo DEMO-', () => {
    const orden2 = {
      numero_orden: 'ORD-2027-002',
      etapa_orden: 2,
      modalidad_pago: 'SEMESTRALIZADA',
      monto_total: 270,
      numero_registro: null,
      conceptos: [{ id_concepto: 'c2', nombre: 'Matrícula Universitaria', pivot: { monto: 80 } }],
      expediente: {
        codigo_expediente: 'EXP-2027-0001',
        postulante: { nombres: 'MARIA', apellidos: 'MENDOZA', ci: '77100001' },
        carrera: { codigo: '187', plan: '4', nombre: 'Ingeniería de Sistemas', tipo: 'SEMESTRAL' },
        gestion: { nombre: '1/2027', tipo: 'SEMESTRAL' },
      },
    };

    const { container } = render(<OrdenPagoTicket orden={orden2} />);

    expect(screen.getByText('N° DE REGISTRO')).toBeInTheDocument();
    expect(screen.getByLabelText('Casilla para N° de Registro manual')).toBeInTheDocument();
    expect(screen.getByText('1/2027')).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/DEMO-/i);
  });
});
