import { Link } from 'react-router-dom';
import {
  isChecklistEditavel,
  type ChecklistDetalhado,
  type FinalidadeChecklist,
} from '@checklist/shared';
import { SituacaoBadge } from '../ui/StatusBadge';

const FINALIDADE_LABEL: Record<FinalidadeChecklist, string> = {
  ENTRADA: 'Entrada',
  SAIDA: 'Saída',
};

interface ExecutionHeaderProps {
  checklist: ChecklistDetalhado;
  finishing: boolean;
  onFinish: () => void;
}

export function ExecutionHeader({
  checklist,
  finishing,
  onFinish,
}: ExecutionHeaderProps) {
  const editable = isChecklistEditavel(checklist.situacao);
  const clampedPct = Math.min(100, Math.max(0, checklist.progresso.percentual));

  const vinculoLabel = checklist.cod_os
    ? `OS #${checklist.cod_os}`
    : checklist.cod_orcamento
      ? `Orç. #${checklist.cod_orcamento}`
      : 'Sem vínculo OS';

  const progressText =
    checklist.progresso.total_itens > 0
      ? `${checklist.progresso.itens_respondidos}/${checklist.progresso.total_itens} itens • ${clampedPct}%`
      : `${checklist.progresso.fotos_obrigatorias_enviadas}/${checklist.progresso.total_fotos_obrigatorias} fotos • ${clampedPct}%`;

  const barColor =
    checklist.situacao === 'CONCLUIDO' || checklist.situacao === 'IMPORTADO'
      ? 'bg-status-success'
      : 'bg-status-progress';

  return (
    <header className="sticky top-0 z-30 bg-light-surface-container-lowest border-b border-light-outline-variant">
      <div className="max-w-6xl mx-auto px-page-margin md:px-gutter-lg lg:px-gutter-xl py-gutter-sm lg:py-gutter-md flex flex-col lg:flex-row lg:items-center lg:justify-between gap-gutter-sm lg:gap-gutter-xl">
        {/* Top Row (Mobile/Tablet) / Left (Desktop): Back + Vehicle Info + Mobile CTA */}
        <div className="flex items-center justify-between gap-gutter-sm lg:shrink-0">
          <div className="flex items-center gap-gutter-sm min-w-0">
            <Link
              to="/"
              aria-label="Voltar para o dashboard"
              className="inline-flex items-center justify-center w-10 h-10 rounded text-light-on-surface hover:bg-light-surface-container-low focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary shrink-0 transition-colors duration-state-change ease-state-change"
            >
              <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                arrow_back
              </span>
            </Link>
            <div className="flex flex-col min-w-0">
              <h1 className="font-headline text-title-md lg:text-title-lg text-light-on-surface leading-tight truncate">
                {checklist.veiculo?.marca_modelo ?? `Veículo #${checklist.cod_veiculo_cliente}`} •{' '}
                <span className="font-mono text-mono-md">{checklist.veiculo?.placa ?? ''}</span>
              </h1>
              <span className="font-body text-body-sm text-light-on-surface-variant truncate">
                Checklist de {FINALIDADE_LABEL[checklist.finalidade]} • {vinculoLabel}
              </span>
            </div>
          </div>

          {/* Mobile/Tablet Finalizar CTA */}
          <div className="lg:hidden shrink-0">
            {editable ? (
              <button
                type="button"
                disabled={finishing}
                onClick={onFinish}
                className="inline-flex items-center justify-center gap-gutter-xs rounded px-gutter-md py-gutter-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary active:scale-[0.99] disabled:opacity-60 transition-colors duration-state-change ease-state-change"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  check_circle
                </span>
                <span className="font-label text-label-lg">
                  {finishing ? 'Finalizando...' : 'Finalizar'}
                </span>
              </button>
            ) : (
              <SituacaoBadge situacao={checklist.situacao} />
            )}
          </div>
        </div>

        {/* Center: Overall Progress Bar */}
        <div className="flex-1 lg:max-w-md flex items-center gap-gutter-sm">
          <div className="flex-1 h-2 rounded-full bg-light-surface-container-high overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-state-change ease-state-change ${barColor}`}
              style={{ width: `${clampedPct}%` }}
            />
          </div>
          <span className="font-label text-label-md text-light-on-surface tabular-nums shrink-0">
            {progressText}
          </span>
        </div>

        {/* Desktop Finalizar CTA */}
        <div className="hidden lg:flex shrink-0">
          {editable ? (
            <button
              type="button"
              disabled={finishing}
              onClick={onFinish}
              className="inline-flex items-center justify-center gap-gutter-xs rounded px-gutter-md py-gutter-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary active:scale-[0.99] disabled:opacity-60 transition-colors duration-state-change ease-state-change"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                check_circle
              </span>
              <span className="font-label text-label-lg">
                {finishing ? 'Finalizando...' : 'Finalizar'}
              </span>
            </button>
          ) : (
            <SituacaoBadge situacao={checklist.situacao} />
          )}
        </div>
      </div>
    </header>
  );
}

