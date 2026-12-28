import imageCompression from 'browser-image-compression';

export interface CompressImageOptions {
  maxSizeMB?: number;
  maxWidthOrHeight?: number;
  initialQuality?: number;
}

/**
 * Comprime imagens no navegador antes do upload para a API (essencial para 4G/Wi-Fi
 * instável em oficinas e no link público APENAS_FOTOS do cliente final).
 */
export async function compressChecklistPhotoWeb(
  file: File,
  options: CompressImageOptions = {},
): Promise<File> {
  return imageCompression(file, {
    maxSizeMB: options.maxSizeMB ?? 0.8,
    maxWidthOrHeight: options.maxWidthOrHeight ?? 1600,
    initialQuality: options.initialQuality ?? 0.8,
    useWebWorker: true,
    fileType: 'image/jpeg',
  });
}

