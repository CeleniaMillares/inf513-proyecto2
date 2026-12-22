import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import Home from '../pages/public/Home';
import PreRegistro from '../pages/public/PreRegistro';
import ToastContainer from '../components/ui/ToastContainer';
import { ToastProvider } from '../context/ToastContext';
import {
  CLAVE_BORRADOR_AVISO_MOSTRADO,
  CLAVE_BORRADOR_PREREGISTRO,
  traducirErrorPreregistro,
} from '../utils/preregistroUx';

const mockGetCarreras = vi.fn();
const mockGetGestiones = vi.fn();
const mockGetRequisitos = vi.fn();
const mockGetRequisitosPorCarrera = vi.fn();
const mockRegistrarPreregistro = vi.fn();

vi.mock('../services/catalogoService', () => ({
  getCarreras: (...args) => mockGetCarreras(...args),
  getGestiones: (...args) => mockGetGestiones(...args),
  getRequisitos: (...args) => mockGetRequisitos(...args),
  getRequisitosPorCarrera: (...args) => mockGetRequisitosPorCarrera(...args),
}));

vi.mock('../services/preregistroService', () => ({
  registrarPreregistro: (...args) => mockRegistrarPreregistro(...args),
  urlComprobantePublico: (codigo, ci) => `http://127.0.0.1:8001/api/consulta/${codigo}/pdf?ci=${ci}`,
}));

vi.mock('../utils/archivoSubida', () => ({
  prepararArchivoSubida: async (file) => file,
}));

const carreraDemo = {
  id_carrera: 'carr-uuid-1',
  codigo: '187',
  plan: '4',
  nombre: 'Ingeniería en Sistemas',
  tipo: 'SEMESTRAL',
  activo: true,
  requisitos: [
    {
      id_requisito: 'req-uuid-1',
      nombre: 'Fotocopia de C.I.',
      obligatorio: true,
      activo: true,
    },
  ],
};

const gestionDemo = {
  id_gestion: 'gest-uuid-1',
  nombre: '1/2027',
  tipo: 'SEMESTRAL',
  fecha_inicio: '2026-12-14',
  fecha_fin: '2027-03-31',
  activa: true,
  vigente: false,
};

describe('PreRegistro Fase 3 UX', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    mockGetCarreras.mockResolvedValue([carreraDemo]);
    mockGetGestiones.mockResolvedValue([gestionDemo]);
    mockGetRequisitos.mockResolvedValue(carreraDemo.requisitos);
    mockGetRequisitosPorCarrera.mockResolvedValue({
      requisitos: carreraDemo.requisitos,
      aviso_fisico: 'Entregar en folder amarillo.',
    });
  });

  it('traduce errores técnicos 422, 500 y de red a mensajes amigables', () => {
    const reqErr = traducirErrorPreregistro({
      response: {
        status: 422,
        data: {
          errors: {
            'documentos.0.id_requisito': ['The selected documentos.0.id_requisito is invalid.'],
          },
        },
      },
    });
    expect(reqErr.datosObsoletos).toBe(true);
    expect(reqErr.mensaje).toContain('Uno o más documentos ya no corresponden a la carrera seleccionada');

    const gestErr = traducirErrorPreregistro({
      response: {
        status: 422,
        data: { errors: { id_gestion: ['The selected id_gestion is invalid.'] } },
      },
    });
    expect(gestErr.mensaje).toContain('La gestión seleccionada ya no está disponible');

    const carrErr = traducirErrorPreregistro({
      response: {
        status: 422,
        data: { errors: { id_carrera: ['The selected id_carrera is invalid.'] } },
      },
    });
    expect(carrErr.datosObsoletos).toBe(true);
    expect(carrErr.mensaje).toContain('La carrera seleccionada ya no está disponible');

    const err500 = traducirErrorPreregistro({ response: { status: 500, data: {} } });
    expect(err500.mensaje).toBe('Ocurrió un error en el servidor. Intenta nuevamente en unos minutos.');

    const errRed = traducirErrorPreregistro({ message: 'Network Error' });
    expect(errRed.mensaje).toBe(
      'No se pudo conectar con el servidor. Verifica tu conexión e intenta nuevamente.'
    );
  });

  it('restaura borrador de localStorage, abre modal de confirmación y muestra resultado final', async () => {
    const user = userEvent.setup();
    localStorage.setItem(
      CLAVE_BORRADOR_PREREGISTRO,
      JSON.stringify({
        paso: 7,
        form: {
          ci: '12345678',
          nombres: 'ANA',
          apellidos: 'PEREZ',
          email: 'ana@gmail.com',
          telefono: '70012345',
          colegio_procedencia: 'Colegio Nacional',
          id_carrera: carreraDemo.id_carrera,
          id_gestion: gestionDemo.id_gestion,
        },
        datosFormulario: {
          forma_ingreso: 'CUP_PSA',
          otra_forma_ingreso: '',
          carrera: { codigo_carrera: '187', plan_carrera: '4', nombre_carrera: 'Ingeniería en Sistemas', lugar_provincia_estudiar: 'Camiri' },
          datos_personales: { apellido_paterno: 'PEREZ', apellido_materno: '', nombres: 'ANA', celular: '70012345', email: 'ana@gmail.com', registro: '', sem_ingreso: '1', anio_ingreso: '2027' },
          seguro_salud: { tiene_seguro: 'NO', nombre_seguro: '', codigo_seguro: '', codigo_asegurado: '' },
          documento_identidad: { tipo_documento: 'NACIONAL', ci: '12345678', expedicion_ci: 'SC', pais_emision: '', codigo_pais: '', pais_nacimiento: 'Bolivia', fecha_nacimiento: '', sexo: null, estado_civil: null, nacionalidad: '', dpto_nacimiento: '', cod_dpto_nacimiento: '', provincia_nacimiento: '', cod_prov_nacimiento: '', grupo_sanguineo: null, factor_sanguineo: null },
          direccion_actual: { zona: '', avenida: 'Av. Bolívar', barrio: 'Central', calle: '', numero_domicilio: '' },
          unidad_educativa: { nombre_unidad_educativa: 'Colegio Nacional', departamento_ue: '', provincia_ue: '', direccion_ue: '', tipo_unidad_educativa: null, turno_unidad_educativa: null, anio_egreso: '', numero_titulo: '', fecha_emision_titulo: '', universidad_seduca: '', cod_universidad_seduca: '' },
        },
      })
    );

    mockRegistrarPreregistro.mockResolvedValue({
      codigo_preregistro: 'PRE-2027-0009',
      pendiente_vigencia: true,
      gestion: gestionDemo,
      postulante: { ci: '12345678' },
    });

    render(
      <MemoryRouter>
        <PreRegistro />
      </MemoryRouter>
    );

    expect(
      await screen.findByText('Tienes un borrador guardado. ¿Deseas continuar donde lo dejaste?')
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    await waitFor(() => {
      expect(screen.getByText('Fotocopia de C.I.')).toBeInTheDocument();
    });

    // Subir archivo para el requisito obligatorio
    const inputFile = document.querySelector('input[type="file"][accept*="pdf"]');
    const file = new File(['%PDF-1.4'], 'ci.pdf', { type: 'application/pdf' });
    await user.upload(inputFile, file);

    await user.click(await screen.findByRole('button', { name: 'Finalizar y Registrar Pre-Registro' }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText(/Verifica que todos tus datos sean correctos/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Confirmar y enviar' }));
    expect(
      await screen.findByText('¡Tu pre-registro fue creado correctamente!')
    ).toBeInTheDocument();
    expect(screen.getByText('PRE-2027-0009')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Copiar código' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Imprimir' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Volver al inicio' })).toBeInTheDocument();
    expect(
      screen.getByText(/La gestión 1\/2027 inicia el 14\/12\/2026/i)
    ).toBeInTheDocument();
    expect(localStorage.getItem(CLAVE_BORRADOR_PREREGISTRO)).toBeNull();
  }, 15000);

  it('limpia el borrador si el backend devuelve 422 por id_requisito inválido', async () => {
    const user = userEvent.setup();
    localStorage.setItem(
      CLAVE_BORRADOR_PREREGISTRO,
      JSON.stringify({
        paso: 7,
        form: {
          ci: '12345678',
          nombres: 'ANA',
          apellidos: 'PEREZ',
          email: 'ana@gmail.com',
          telefono: '70012345',
          colegio_procedencia: '',
          id_carrera: carreraDemo.id_carrera,
          id_gestion: gestionDemo.id_gestion,
        },
        datosFormulario: {
          forma_ingreso: 'CUP_PSA',
          otra_forma_ingreso: '',
          carrera: { codigo_carrera: '187', plan_carrera: '4', nombre_carrera: 'Ingeniería en Sistemas', lugar_provincia_estudiar: 'Camiri' },
          datos_personales: { apellido_paterno: 'PEREZ', apellido_materno: '', nombres: 'ANA', celular: '70012345', email: 'ana@gmail.com', registro: '', sem_ingreso: '1', anio_ingreso: '2027' },
          seguro_salud: { tiene_seguro: 'NO', nombre_seguro: '', codigo_seguro: '', codigo_asegurado: '' },
          documento_identidad: { tipo_documento: 'NACIONAL', ci: '12345678', expedicion_ci: 'SC', pais_emision: '', codigo_pais: '', pais_nacimiento: 'Bolivia', fecha_nacimiento: '', sexo: null, estado_civil: null, nacionalidad: '', dpto_nacimiento: '', cod_dpto_nacimiento: '', provincia_nacimiento: '', cod_prov_nacimiento: '', grupo_sanguineo: null, factor_sanguineo: null },
          direccion_actual: { zona: '', avenida: 'Av. Bolívar', barrio: 'Central', calle: '', numero_domicilio: '' },
          unidad_educativa: { nombre_unidad_educativa: '', departamento_ue: '', provincia_ue: '', direccion_ue: '', tipo_unidad_educativa: null, turno_unidad_educativa: null, anio_egreso: '', numero_titulo: '', fecha_emision_titulo: '', universidad_seduca: '', cod_universidad_seduca: '' },
        },
      })
    );

    mockRegistrarPreregistro.mockRejectedValue({
      response: {
        status: 422,
        data: {
          errors: {
            'documentos.0.id_requisito': ['The selected documentos.0.id_requisito is invalid.'],
          },
        },
      },
    });

    render(
      <ToastProvider>
        <MemoryRouter>
          <PreRegistro />
          <ToastContainer />
        </MemoryRouter>
      </ToastProvider>
    );

    await user.click(await screen.findByRole('button', { name: 'Continuar' }));
    const inputFile = document.querySelector('input[type="file"][accept*="pdf"]');
    await user.upload(inputFile, new File(['%PDF-1.4'], 'ci.pdf', { type: 'application/pdf' }));
    await user.click(await screen.findByRole('button', { name: 'Finalizar y Registrar Pre-Registro' }));
    await user.click(await screen.findByRole('button', { name: 'Confirmar y enviar' }));

    expect(
      (await screen.findAllByText(/La información académica fue actualizada\. Recarga esta página para continuar\./i)).length
    ).toBeGreaterThan(0);
    expect(localStorage.getItem(CLAVE_BORRADOR_PREREGISTRO)).toBeNull();
  }, 15000);

  it('muestra la sección Guía rápida en Home.jsx con 5 pasos y botón Iniciar pre-registro', async () => {
    render(
      <MemoryRouter>
        <Home />
      </MemoryRouter>
    );

    expect(await screen.findByText('¿Cómo hacer mi pre-registro?')).toBeInTheDocument();
    expect(screen.getByText('Selecciona tu forma de ingreso.')).toBeInTheDocument();
    expect(screen.getByText('Elige carrera y gestión.')).toBeInTheDocument();
    expect(screen.getByText('Completa tus datos.')).toBeInTheDocument();
    expect(screen.getByText('Sube tus documentos.')).toBeInTheDocument();
    expect(screen.getByText('Guarda tu código de pre-registro.')).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: 'Iniciar pre-registro' })).toHaveAttribute(
      'href',
      '/preregistro'
    );
  });

  it('muestra el aviso de borrador una sola vez y bloquea la gestión auto-seleccionada', async () => {
    localStorage.setItem(
      CLAVE_BORRADOR_PREREGISTRO,
      JSON.stringify({
        paso: 2,
        form: {
          ci: '12345678',
          nombres: 'ANA',
          apellidos: 'PEREZ',
          id_carrera: carreraDemo.id_carrera,
          id_gestion: gestionDemo.id_gestion,
        },
        datosFormulario: {
          forma_ingreso: 'CUP_PSA',
          carrera: { codigo_carrera: '187', plan_carrera: '4', nombre_carrera: 'Ingeniería en Sistemas', lugar_provincia_estudiar: 'Camiri' },
          datos_personales: { apellido_paterno: 'PEREZ', apellido_materno: '', nombres: 'ANA' },
          seguro_salud: { tiene_seguro: 'NO' },
          documento_identidad: { tipo_documento: 'NACIONAL', ci: '12345678' },
          direccion_actual: { avenida: 'Av. Bolívar' },
          unidad_educativa: {},
        },
      })
    );

    const { unmount } = render(
      <MemoryRouter>
        <PreRegistro />
      </MemoryRouter>
    );

    expect(
      await screen.findByText('Tienes un borrador guardado. ¿Deseas continuar donde lo dejaste?')
    ).toBeInTheDocument();
    expect(localStorage.getItem(CLAVE_BORRADOR_AVISO_MOSTRADO)).toBe('1');

    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    const inputGestion = await screen.findByLabelText(/Gestión académica/i);
    expect(inputGestion.tagName).toBe('INPUT');
    expect(inputGestion).toHaveAttribute('readonly');
    expect(inputGestion).toHaveValue('1/2027 — Semestral');
    unmount();

    render(
      <MemoryRouter>
        <PreRegistro />
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(mockGetCarreras).toHaveBeenCalledTimes(2);
    });
    expect(
      screen.queryByText('Tienes un borrador guardado. ¿Deseas continuar donde lo dejaste?')
    ).not.toBeInTheDocument();
  });
});
