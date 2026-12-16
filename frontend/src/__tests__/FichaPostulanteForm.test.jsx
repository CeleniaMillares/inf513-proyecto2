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

    const selectDepto = screen.getByLabelText('Dpto. de nacimiento');
    await user.selectOptions(selectDepto, 'Extranjero');

    expect(screen.getByTestId('cod-depto')).toHaveTextContent('1');
    expect(screen.getByTestId('cod-prov')).toHaveTextContent('1');
  });
});
