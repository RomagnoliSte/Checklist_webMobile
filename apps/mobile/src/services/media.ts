import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';

export interface MobileCapturedPhoto {
  uri: string;
  name: string;
  type: 'image/jpeg';
  /**
   * Expo SDK 58 (`expo/fetch` WinterCG) exige `bytes()` em objetos passados via FormData
   * (objetos legados com apenas `uri` lançam "Unsupported FormDataPart implementation").
   */
  bytes: () => Uint8Array;
  width: number;
  height: number;
}

const BASE64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const BASE64_LOOKUP = new Uint8Array(256).fill(255);
for (let i = 0; i < BASE64_CHARS.length; i++) {
  BASE64_LOOKUP[BASE64_CHARS.charCodeAt(i)] = i;
}

function base64ToUint8Array(base64: string): Uint8Array {
  const clean = base64.replace(/^data:[^;]+;base64,/, '').replace(/[^A-Za-z0-9+/=]/g, '');
  let padding = 0;
  if (clean.endsWith('==')) padding = 2;
  else if (clean.endsWith('=')) padding = 1;

  const byteLength = Math.floor((clean.length * 3) / 4) - padding;
  const bytes = new Uint8Array(byteLength);

  let p = 0;
  for (let i = 0; i < clean.length; i += 4) {
    const a = BASE64_LOOKUP[clean.charCodeAt(i)] ?? 0;
    const b = BASE64_LOOKUP[clean.charCodeAt(i + 1)] ?? 0;
    const c = BASE64_LOOKUP[clean.charCodeAt(i + 2)] ?? 0;
    const d = BASE64_LOOKUP[clean.charCodeAt(i + 3)] ?? 0;

    const triple = (a << 18) | (b << 12) | (c << 6) | d;
    if (p < byteLength) bytes[p++] = (triple >> 16) & 0xff;
    if (p < byteLength) bytes[p++] = (triple >> 8) & 0xff;
    if (p < byteLength) bytes[p++] = triple & 0xff;
  }

  return bytes;
}

function normalizeLocalUri(uri: string): string {
  if (!uri) return uri;
  if (/^(file|content|ph|assets-library):\/\//i.test(uri)) {
    return uri;
  }
  return `file://${uri}`;
}

/**
 * Redimensiona e comprime fotos capturadas no dispositivo móvel antes do envio à API
 * (essencial para oficinas com Wi-Fi/4G instável).
 * Retorna `bytes()` compatível com `expo/fetch` (Expo SDK 58) e `uri` para fallback.
 */
export async function compressChecklistPhotoMobile(
  uri: string,
  maxWidth = 1600,
  compress = 0.78,
): Promise<MobileCapturedPhoto> {
  let result: { uri: string; width: number; height: number; base64?: string };

  if (typeof ImageManipulator.ImageManipulator?.manipulate === 'function') {
    const context = ImageManipulator.ImageManipulator.manipulate(uri);
    context.resize({ width: maxWidth });
    const rendered = await context.renderAsync();
    result = await rendered.saveAsync({
      compress,
      format: ImageManipulator.SaveFormat.JPEG,
      base64: true,
    });
    context.release();
    rendered.release();
  } else {
    result = await ImageManipulator.manipulateAsync(
      uri,
      [{ resize: { width: maxWidth } }],
      {
        compress,
        format: ImageManipulator.SaveFormat.JPEG,
        base64: true,
      },
    );
  }

  if (!result.base64) {
    throw new Error('Não foi possível ler os bytes da imagem comprimida.');
  }

  const photoBytes = base64ToUint8Array(result.base64);

  return {
    uri: normalizeLocalUri(result.uri),
    name: `checklist-${Date.now()}.jpg`,
    type: 'image/jpeg',
    bytes: () => photoBytes,
    width: result.width,
    height: result.height,
  };
}

export async function capturePhotoFromCamera(): Promise<MobileCapturedPhoto | null> {
  const permission = await ImagePicker.requestCameraPermissionsAsync();
  if (!permission.granted) {
    throw new Error('Permissão de câmera negada pelo usuário.');
  }

  const result = await ImagePicker.launchCameraAsync({
    mediaTypes: ['images'],
    quality: 0.9,
    allowsEditing: false,
    exif: false,
  });

  const asset = result.canceled ? undefined : result.assets[0];
  if (!asset) return null;

  return compressChecklistPhotoMobile(asset.uri);
}

export async function pickPhotoFromGallery(): Promise<MobileCapturedPhoto | null> {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) {
    throw new Error('Permissão da galeria negada pelo usuário.');
  }

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    quality: 0.9,
    allowsEditing: false,
    exif: false,
  });

  const asset = result.canceled ? undefined : result.assets[0];
  if (!asset) return null;

  return compressChecklistPhotoMobile(asset.uri);
}
