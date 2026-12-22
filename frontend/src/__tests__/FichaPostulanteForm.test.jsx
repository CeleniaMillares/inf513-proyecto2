import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import FichaPostulanteForm, {
  SECCIONES_FICHA,
  crearFichaInicial,
} from '../components/formularios/FichaPostulanteForm';

function FichaControlada() {
  const [ficha, setFicha] = useState(() => crearFichaInicial({}, {}));
  return (
    <div>
      <FichaPostulanteForm value={ficha} onChange={setFicha} />
      <output data-testid="cod-depto">{ficha.documento_identidad.cod_dpto_nacimiento}</output>
      <output data-testid="cod-prov">{ficha.documento_identidad.cod_prov_nacimiento}</output>
    </div>
  );
}

describe('FichaPostulanteForm', () => {
  it('renderiza las 6 secciones oficiales de la ficha UAGRM', () => {
    render(<FichaControlada />);

    expect(SECCIONES_FICHA).toHaveLength(6);
    SECCIONES_FICHA.forEach((titulo) => {
      expect(screen.getByText(titulo)).toBeInTheDocument();
    });
  });

  it('fuerza código de departamento "1" y provincia "1" al elegir Dpto. "Extranjero"', async () => {
    const user = userEvent.setup();
    render(<FichaControlada />);

    const radioExtranjero = screen.getByRole('radio', { name: 'Extranjero' });
    await user.click(radioExtranjero);

    expect(screen.getByTestId('cod-depto')).toHaveTextContent('1');
    expect(screen.getByTestId('cod-prov')).toHaveTextContent('1');
  });

  it('auto-selecciona Camiri en solo lectura y excluye Extranjero para bolivianos', () => {
    render(<FichaControlada />);

    const inputSede = screen.getByLabelText('Lugar o provincia a estudiar');
    expect(inputSede).toHaveValue('Camiri');
    expect(inputSede).toHaveAttribute('readonly');

    const selectDepto = screen.getByLabelText('Dpto. de nacimiento');
    const opcionesDepto = Array.from(selectDepto.querySelectorAll('option')).map((o) => o.textContent);
    expect(opcionesDepto.some((t) => t.includes('Extranjero'))).toBe(false);
  });

  it('muestra grupo sanguíneo como selects con opción vacía, asterisco dinámico y validaciones inline', async () => {
    const user = userEvent.setup();
    render(<FichaControlada />);

    const selectTipo = screen.getByLabelText('Grupo Sanguíneo — Tipo');
    const selectFactor = screen.getByLabelText('Grupo Sanguíneo — Factor');
    expect(selectTipo.tagName).toBe('SELECT');
    expect(selectFactor.tagName).toBe('SELECT');
    expect(selectTipo).toHaveValue('');
    expect(selectFactor).toHaveValue('');

    const inputNombres = screen.getByLabelText(/Nombres/);
    expect(inputNombres.closest('label')?.textContent).toContain('*');
    await user.type(inputNombres, 'Ana123');
    expect(inputNombres.closest('label')?.textContent).not.toContain('*');
    expect(screen.getByText('El nombre solo puede contener letras, tildes y ñ.')).toBeInTheDocument();

    const inputBarrio = screen.getByLabelText('Barrio');
    expect(inputBarrio.closest('label')?.textContent).not.toContain('*');

    const inputAvenida = screen.getByLabelText(/Avenida/);
    expect(inputAvenida.placeholder).toContain('Humberto Suárez Roca');
    expect(inputAvenida.closest('label')?.textContent).toContain('*');
    await user.type(inputAvenida, 'Av. Bolívar');
    expect(inputAvenida.closest('label')?.textContent).not.toContain('*');

    const inputFecha = screen.getByLabelText('Fecha de Nacimiento');
    await user.type(inputFecha, '2020-01-01');
    expect(screen.getByText('La edad debe estar entre 15 y 80 años.')).toBeInTheDocument();
  }, 15000);

  it('oculta Registro, Semestre de Ingreso y Año de Ingreso en modoPublico={true}', () => {
    const { rerender } = render(<FichaPostulanteForm value={crearFichaInicial({}, {})} onChange={() => {}} />);
    expect(screen.getByLabelText('Registro')).toBeInTheDocument();
    expect(screen.getByLabelText('Semestre de Ingreso')).toBeInTheDocument();
    expect(screen.getByLabelText('Año de Ingreso')).toBeInTheDocument();

    rerender(<FichaPostulanteForm value={crearFichaInicial({}, {})} onChange={() => {}} modoPublico />);
    expect(screen.queryByLabelText('Registro')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Semestre de Ingreso')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Año de Ingreso')).not.toBeInTheDocument();
  });
});
