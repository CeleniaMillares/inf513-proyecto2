import {
  esGestionCompatibleConCarrera,
  extraerSemestreGestion,
  filtrarGestionesCompatibles,
} from '../utils/gestionCalendario';

describe('gestionCalendario', () => {
  const gestiones = [
    { id_gestion: 'g1', nombre: '1/2027', tipo: 'SEMESTRAL' },
    { id_gestion: 'g2', nombre: '1/2027', tipo: 'ANUAL' },
    { id_gestion: 'g3', nombre: '2/2027', tipo: 'SEMESTRAL' },
  ];

  it('extrae correctamente el semestre 1 o 2 desde nombres arábigos o romanos', () => {
    expect(extraerSemestreGestion('1/2027')).toBe(1);
    expect(extraerSemestreGestion('2/2027')).toBe(2);
    expect(extraerSemestreGestion('II-2027')).toBe(2);
  });

  it('bloquea gestiones 2/YYYY para carreras ANUAL y MEDICINA, pero las permite para SEMESTRAL', () => {
    const sistemas = { codigo: '187', nombre: 'Ingeniería de Sistemas', tipo: 'SEMESTRAL' };
    const derecho = { codigo: '157', nombre: 'Derecho', tipo: 'ANUAL' };
    const medicina = { codigo: '129', nombre: 'Medicina', tipo: 'ANUAL' };

    expect(filtrarGestionesCompatibles(gestiones, sistemas).map((g) => g.id_gestion)).toEqual(['g1', 'g3']);
    expect(filtrarGestionesCompatibles(gestiones, derecho).map((g) => g.id_gestion)).toEqual(['g2']);
    expect(esGestionCompatibleConCarrera(gestiones[2], medicina)).toBe(false);
  });
});
