const REGEX_FIXO_FORMATADO = /^\(\d{2}\) \d{4}-\d{4}$/;
const REGEX_CELULAR_FORMATADO = /^\(\d{2}\) \d{5}-\d{4}$/;

export function extrairDigitosTelefoneBR(raw: string): string {
  let digits = raw.replace(/\D/g, '');
  if (digits.length > 11 && digits.startsWith('55')) {
    digits = digits.slice(2);
  }
  return digits.slice(0, 11);
}

export function formatarTelefoneBR(raw: string): string {
  const digits = extrairDigitosTelefoneBR(raw);
  if (!digits) return '';

  if (digits.length <= 2) {
    return `(${digits}`;
  }
  if (digits.length <= 6) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  }
  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7, 11)}`;
}

export function normalizarTelefoneCadastroBR(raw?: string | null): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';

  if (REGEX_FIXO_FORMATADO.test(trimmed) || REGEX_CELULAR_FORMATADO.test(trimmed)) {
    return trimmed;
  }

  return formatarTelefoneBR(trimmed);
}

export function isTelefoneBROpcionalValido(raw?: string | null): boolean {
  if (!raw || !raw.trim()) return true;
  const digits = extrairDigitosTelefoneBR(raw);
  return digits.length === 10 || digits.length === 11;
}

