import type { FinalidadeChecklist, SituacaoChecklist } from '@checklist/shared';

const FINALIDADE_LABEL: Record<FinalidadeChecklist, string> = {
  ENTRADA: 'Entrada',
  SAIDA: 'Saída',
};

const SITUACAO_CONFIG: Record<
  SituacaoChecklist,
  { label: string; className: string }
> = {
  RASCUNHO: {
    label: 'Rascunho',
    className: 'bg-badge-neutral-bg text-on-badge-neutral-bg',
  },
  EM_ANDAMENTO: {
    label: 'Em Andamento',
    className: 'bg-status-progress-bg text-on-status-progress-bg',
  },
  AGUARDANDO_CLIENTE: {
    label: 'Link Cliente',
    className: 'bg-status-info-bg text-on-status-info-bg',
  },
  CONCLUIDO: {
    label: 'Concluído',
    className: 'bg-status-success-bg text-on-status-success-bg',
  },
  IMPORTADO: {
    label: 'Importado OS',
    className: 'bg-status-success-bg text-on-status-success-bg',
  },
  CANCELADO: {
    label: 'Cancelado',
    className: 'bg-light-error-container text-light-on-error-container',
  },
};

export function FinalidadeBadge({ finalidade }: { finalidade: FinalidadeChecklist }) {
  return (
    <span className="inline-flex items-center rounded px-gutter-sm py-gutter-xs bg-badge-neutral-bg text-on-badge-neutral-bg shrink-0">
      <span className="font-label text-label-md">{FINALIDADE_LABEL[finalidade]}</span>
    </span>
  );
}

export function SituacaoBadge({ situacao }: { situacao: SituacaoChecklist }) {
  const cfg = SITUACAO_CONFIG[situacao];
  return (
    <span
      role="status"
      className={`inline-flex items-center rounded px-gutter-sm py-gutter-xs shrink-0 ${cfg.className}`}
    >
      <span className="font-label text-label-md">{cfg.label}</span>
    </span>
  );
}

export function ExpirationWarningBadge({ diasRestantes }: { diasRestantes: number }) {
  const texto =
    diasRestantes <= 0
      ? 'Sem vínculo OS (Expira hoje)'
      : diasRestantes === 1
        ? 'Sem vínculo OS (Expira em 1 dia)'
        : `Sem vínculo OS (Expira em ${diasRestantes} dias)`;

  return (
    <span
      role="status"
      className="inline-flex items-center gap-gutter-xs rounded px-gutter-sm py-gutter-xs bg-status-warning-bg text-on-status-warning-bg"
    >
      <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
        schedule
      </span>
      <span className="font-label text-label-md">{texto}</span>
    </span>
  );
}

