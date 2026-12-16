import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import BotonVolver from '../components/layout/BotonVolver';

describe('BotonVolver', () => {
  it('renderiza la etiqueta por defecto "Volver" y ejecuta onClick personalizado', async () => {
    const user = userEvent.setup();
    const handleClick = vi.fn();

    render(
      <MemoryRouter>
        <BotonVolver onClick={handleClick} />
      </MemoryRouter>
    );

    const boton = screen.getByRole('button', { name: /Volver/i });
    expect(boton).toBeInTheDocument();

    await user.click(boton);
    expect(handleClick).toHaveBeenCalledTimes(1);
  });

  it('permite personalizar la etiqueta del botón', () => {
    render(
      <MemoryRouter>
        <BotonVolver label="Regresar al listado" />
      </MemoryRouter>
    );

    expect(screen.getByRole('button', { name: /Regresar al listado/i })).toBeInTheDocument();
  });
});
