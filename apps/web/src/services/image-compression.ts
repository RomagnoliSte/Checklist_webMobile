import imageCompression from 'browser-image-compression';

export interface CompressImageOptions {
  maxSizeMB?: number;
  maxWidthOrHeight?: number;
  initialQuality?: number;
}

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

