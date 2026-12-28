import { createChecklistApiClient } from '@checklist/shared';

const DEFAULT_BASE_URL =
  typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3333';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || DEFAULT_BASE_URL;
export const ACTIVE_COD_CICOM = Number(import.meta.env.VITE_COD_CICOM ?? 482);

export const apiClient = createChecklistApiClient({
  baseUrl: API_BASE_URL,
  getCodCicom: () => ACTIVE_COD_CICOM,
  getAuthToken: () => localStorage.getItem('checklist_auth_token'),
});
