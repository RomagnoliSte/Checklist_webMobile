import { Platform } from 'react-native';
import { createChecklistApiClient } from '@checklist/shared';

const DEFAULT_HOST = Platform.OS === 'android' ? 'http://10.0.2.2:3333' : 'http://localhost:3333';
export const API_BASE_URL = (process.env.EXPO_PUBLIC_API_BASE_URL ?? DEFAULT_HOST).replace(
  /\/+$/,
  '',
);
export const ACTIVE_COD_CICOM = Number(process.env.EXPO_PUBLIC_COD_CICOM ?? 482);
export const PUBLIC_WEB_BASE_URL = (
  process.env.EXPO_PUBLIC_WEB_BASE_URL ?? 'http://localhost:5173'
).replace(/\/+$/, '');

export function resolveApiMediaUrl(urlOrChave?: string | null): string | undefined {
  if (!urlOrChave) return undefined;
  if (/^https?:\/\//i.test(urlOrChave)) return urlOrChave;
  const path = urlOrChave.startsWith('/') ? urlOrChave : `/uploads/${urlOrChave}`;
  return `${API_BASE_URL}${path}`;
}

export const mobileApiClient = createChecklistApiClient({
  baseUrl: API_BASE_URL,
  getCodCicom: () => ACTIVE_COD_CICOM,
});
