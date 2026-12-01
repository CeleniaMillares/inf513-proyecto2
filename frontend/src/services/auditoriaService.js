import api from './api';

function construirParams({ q, accion, usuario, resultado, page, fecha_inicio, fecha_fin, id_gestion }) {
  const params = {
    q: q || undefined,
    accion: accion || undefined,
    usuario: usuario || undefined,
    resultado: resultado || undefined,
    page: page || 1,
    fecha_inicio: fecha_inicio || undefined,
    fecha_fin: fecha_fin || undefined,
    id_gestion: id_gestion || undefined,
  };

  return Object.fromEntries(Object.entries(params).filter(([, valor]) => valor !== undefined));
}

export async function getAuditoria(filtros = {}) {
  const { data } = await api.get('/admin/auditoria', {
    params: construirParams(filtros),
  });

  const paginador = data.paginacion?.links
    ? data.paginacion
    : data.links && data.total !== undefined
      ? data
      : data.data?.links
        ? data.data
        : null;

  return {
    auditoria: data.auditoria ?? paginador?.data ?? (Array.isArray(data.data) ? data.data : []),
    resumen: data.resumen ?? null,
    paginacion: paginador ?? data.paginacion ?? null,
  };
}

export async function descargarAuditoriaPdf(filtros = {}) {
  const response = await api.get('/auditoria/pdf', {
    params: construirParams(filtros),
    responseType: 'blob',
  });

  const url = URL.createObjectURL(new Blob([response.data], { type: 'application/pdf' }));
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = 'auditoria.pdf';
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
