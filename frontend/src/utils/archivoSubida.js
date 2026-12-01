const EXTENSIONES_IMAGEN = ['jpg', 'jpeg', 'png', 'webp', 'heic', 'heif'];

function esPdf(archivo) {
  if (!archivo) return false;
  const extension = archivo.name?.split('.').pop()?.toLowerCase() ?? '';
  return archivo.type === 'application/pdf' || extension === 'pdf';
}

function esImagen(archivo) {
  if (!archivo) return false;
  const extension = archivo.name?.split('.').pop()?.toLowerCase() ?? '';
  return archivo.type?.startsWith('image/') || EXTENSIONES_IMAGEN.includes(extension);
}

export async function optimizarArchivoSubida(archivo) {
  if (!archivo || esPdf(archivo)) return archivo;

  const imagen = await createImageBitmap(archivo);
  const escala = Math.min(1, 1400 / Math.max(imagen.width, imagen.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(imagen.width * escala));
  canvas.height = Math.max(1, Math.round(imagen.height * escala));
  const contexto = canvas.getContext('2d');
  if (!contexto) {
    imagen.close();
    throw new Error('No se pudo preparar la imagen para la subida.');
  }
  contexto.drawImage(imagen, 0, 0, canvas.width, canvas.height);
  imagen.close();

  const blob = await new Promise((resolve, reject) => {
    canvas.toBlob(
      (resultado) =>
        resultado
          ? resolve(resultado)
          : reject(new Error('No se pudo comprimir la imagen seleccionada.')),
      'image/jpeg',
      0.78
    );
  });

  const baseNombre = (archivo.name || '').replace(/\.[^.]+$/, '') || 'documento';
  return new File([blob], `${baseNombre}.jpg`, {
    type: 'image/jpeg',
    lastModified: Date.now(),
  });
}

export async function prepararArchivoSubida(archivo, { maxBytes = 2 * 1024 * 1024 } = {}) {
  if (!archivo) return null;

  const maxMb = Math.max(1, Math.round(maxBytes / (1024 * 1024)));

  if (esPdf(archivo)) {
    if (archivo.size > maxBytes) {
      throw new Error(`El PDF no puede superar los ${maxMb} MB.`);
    }
    return archivo;
  }

  if (!esImagen(archivo)) {
    throw new Error('Solo se permiten archivos PDF o fotos JPG, PNG y WEBP.');
  }

  const optimizado = await optimizarArchivoSubida(archivo);
  if (optimizado.size > maxBytes) {
    throw new Error(`La imagen optimizada supera los ${maxMb} MB permitidos.`);
  }

  return optimizado;
}
