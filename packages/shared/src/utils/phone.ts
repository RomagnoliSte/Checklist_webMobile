/**
 * Utilitário compartilhado de formatação e validação de telefone/celular brasileiro.
 * - Telefone fixo (10 dígitos): (00) 0000-0000
 * - Celular (11 dígitos):       (00) 00000-0000
 *
 * Trata automaticamente valores vindos sem máscara, com DDI +55 ou com formatação incorreta,
 * sem alterar valores que já estejam válidos.
 */

const REGEX_FIXO_FORMATADO = /^\(\d{2}\) \d{4}-\d{4}$/;
const REGEX_CELULAR_FORMATADO = /^\(\d{2}\) \d{5}-\d{4}$/;

export function extrairDigitosTelefoneBR(raw: string): string {
  let digits = raw.replace(/\D/g, '');
  // Remove prefixo DDI 55 quando colado com código do país (12 ou 13 dígitos)
  if (digits.length > 11 && digits.startsWith('55')) {
    digits = digits.slice(2);
  }
  return digits.slice(0, 11);
}

/**
 * Formata progressivamente durante a digitação (onChange) para:
 * - até 10 dígitos: (00) 0000-0000
 * - 11 dígitos:     (00) 00000-0000
 */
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

/**
 * Normaliza um telefone recebido do cadastro/API:
 * - Se vazio/nulo -> retorna '' (para o usuário preencher)
 * - Se já está exatamente em (00) 0000-0000 ou (00) 00000-0000 -> mantém sem alterar
 * - Se está desformatado ou incorreto -> ajusta para a máscara correta
 */
export function normalizarTelefoneCadastroBR(raw?: string | null): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';

  if (REGEX_FIXO_FORMATADO.test(trimmed) || REGEX_CELULAR_FORMATADO.test(trimmed)) {
    return trimmed;
  }

  return formatarTelefoneBR(trimmed);
}

/**
 * Retorna true se o telefone estiver vazio (opcional) ou tiver 10 (fixo) / 11 (celular) dígitos válidos.
 */
export function isTelefoneBROpcionalValido(raw?: string | null): boolean {
  if (!raw || !raw.trim()) return true;
  const digits = extrairDigitosTelefoneBR(raw);
  return digits.length === 10 || digits.length === 11;
}

