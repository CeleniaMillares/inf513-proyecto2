import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import EstadoBadge from '../components/ui/EstadoBadge';
import Boton from '../components/ui/Boton';
import Breadcrumbs from '../components/layout/Breadcrumbs';

describe('Componentes compartidos UI (Fase B)', () => {
  it('renderiza EstadoBadge con color y etiqueta consistentes para los 9 estados', () => {
    const casos = [
      ['PRE_REGISTRADO', 'En revisión', 'bg-blue-100'],
      ['OBSERVADO', 'Observado', 'bg-rose-100'],
      ['APROBADO', 'Documentos Aprobados', 'bg-emerald-100'],
      ['LISTO_REGISTRO', 'Listo para Registro', 'bg-green-100'],
      ['RECIBIDO', 'Recibido', 'bg-blue-100'],
      ['VALIDADO', 'Validado', 'bg-emerald-100'],
      ['PENDIENTE', 'Pendiente', 'bg-amber-100'],
      ['PRESTADO', 'Prestado', 'bg-amber-100'],
      ['EN_ARCHIVO', 'En archivo', 'bg-green-100'],
    ];

    casos.forEach(([estado, etiqueta, claseEsperada]) => {
      const { unmount } = render(<EstadoBadge estado={estado} />);
      const badge = screen.getByText(etiqueta);
      expect(badge).toBeInTheDocument();
      expect(badge.className).toContain(claseEsperada);
      unmount();
    });
  });

  it('aplica variantes y tamaños correctamente en Boton', () => {
    const { rerender } = render(<Boton variant="primario" size="sm">Acción</Boton>);
    let btn = screen.getByRole('button', { name: 'Acción' });
    expect(btn.className).toContain('bg-blue-600');
    expect(btn.className).toContain('min-h-9');

    rerender(<Boton variant="exito" size="md">Guardar</Boton>);
    btn = screen.getByRole('button', { name: 'Guardar' });
    expect(btn.className).toContain('bg-green-600');
    expect(btn.className).toContain('min-h-11');

    rerender(<Boton variant="peligro" size="lg">Eliminar</Boton>);
    btn = screen.getByRole('button', { name: 'Eliminar' });
    expect(btn.className).toContain('bg-rose-600');
    expect(btn.className).toContain('min-h-12');

    rerender(<Boton variant="secundario" size="sm">Cancelar</Boton>);
    btn = screen.getByRole('button', { name: 'Cancelar' });
    expect(btn.className).toContain('border-slate-300');
  });

  it('renderiza Breadcrumbs con enlaces, separador y aria-current en el último ítem', () => {
    render(
      <MemoryRouter>
        <Breadcrumbs
          items={[
            { label: 'Revisión de Documentos', to: '/admin/revision' },
            { label: 'EXP-2027-0001' },
          ]}
        />
      </MemoryRouter>
    );

    const nav = screen.getByRole('navigation', { name: 'Ruta de navegación' });
    expect(nav).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Revisión de Documentos' })).toHaveAttribute(
      'href',
      '/admin/revision'
    );
    expect(screen.getByText('›')).toBeInTheDocument();
    expect(screen.getByText('EXP-2027-0001')).toHaveAttribute('aria-current', 'page');
  });
});
