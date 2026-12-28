import { hasVinculoOsOuOrcamento, type ChecklistResumoCard } from '@checklist/shared';
import {
  ExpirationWarningBadge,
  FinalidadeBadge,
  SituacaoBadge,
} from '../ui/StatusBadge';

interface ChecklistCardProps {
  checklist: ChecklistResumoCard;
  onContinue: (checklist: ChecklistResumoCard) => void;
  onShareLink: (checklist: ChecklistResumoCard) => void;
  onViewPdf: (checklist: ChecklistResumoCard) => void;
  sharing?: boolean;
}

function getProgressBarColor(
  checklist: ChecklistResumoCard,
  semVinculo: boolean,
): string {
  if (checklist.situacao === 'CONCLUIDO' || checklist.situacao === 'IMPORTADO') {
    return 'bg-status-success';
  }
  if (checklist.situacao === 'AGUARDANDO_CLIENTE') {
    return 'bg-status-info';
  }
  if (semVinculo) {
    return 'bg-status-warning';
  }
  return 'bg-status-progress';
}

export function ChecklistCard({
  checklist,
  onContinue,
  onShareLink,
  onViewPdf,
  sharing = false,
}: ChecklistCardProps) {
  const temVinculo = hasVinculoOsOuOrcamento(checklist);
  const isConcluido =
    checklist.situacao === 'CONCLUIDO' || checklist.situacao === 'IMPORTADO';
  const isLinkCliente = checklist.situacao === 'AGUARDANDO_CLIENTE';
  const barColor = getProgressBarColor(checklist, !temVinculo);

  const resumoItens =
    checklist.progresso.total_itens > 0
      ? `${checklist.progresso.itens_respondidos}/${checklist.progresso.total_itens} itens • ${checklist.progresso.total_fotos} fotos`
      : `${checklist.progresso.fotos_obrigatorias_enviadas}/${checklist.progresso.total_fotos_obrigatorias} fotos enviadas`;

  return (
    <article className="h-full flex flex-col justify-between gap-gutter-md rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md hover:border-light-secondary transition-colors duration-state-change ease-state-change">
      <div className="flex flex-col gap-gutter-md">
        {/* Card Header: Vehicle + Plate, Client, Finalidade */}
        <header className="flex items-start justify-between gap-gutter-sm">
          <div className="flex flex-col gap-gutter-xs min-w-0">
            <h2 className="font-headline text-title-md text-light-on-surface font-bold">
              {checklist.veiculo_modelo} -{' '}
              <span className="font-mono text-mono-md">{checklist.veiculo_placa}</span>
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant truncate">
              {checklist.cliente_nome}
            </p>
          </div>
          <FinalidadeBadge finalidade={checklist.finalidade} />
        </header>

        {/* Link / OS / Expiration + Status Badge */}
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
          {!temVinculo && checklist.dias_para_expiracao !== null ? (
            <>
              <ExpirationWarningBadge diasRestantes={checklist.dias_para_expiracao} />
              {isLinkCliente && <SituacaoBadge situacao={checklist.situacao} />}
            </>
          ) : (
            <>
              {checklist.cod_os && checklist.cod_os > 0 ? (
                <span className="font-mono text-mono-sm text-light-on-surface-variant inline-flex items-center gap-gutter-xs">
                  <span
                    className="material-symbols-outlined text-[16px] text-light-secondary"
                    aria-hidden="true"
                  >
                    assignment
                  </span>
                  OS #{checklist.cod_os}
                </span>
              ) : checklist.cod_orcamento && checklist.cod_orcamento > 0 ? (
                <span className="font-mono text-mono-sm text-light-on-surface-variant inline-flex items-center gap-gutter-xs">
                  <span
                    className="material-symbols-outlined text-[16px] text-light-secondary"
                    aria-hidden="true"
                  >
                    request_quote
                  </span>
                  Orç. #{checklist.cod_orcamento}
                </span>
              ) : (
                <span className="font-mono text-mono-sm text-light-on-surface-variant">
                  Checklist #{checklist.cod_checklist}
                </span>
              )}
              <SituacaoBadge situacao={checklist.situacao} />
            </>
          )}
        </div>

        {/* Progress Bar */}
        <div className="flex flex-col gap-gutter-xs">
          <div className="flex items-center justify-between gap-gutter-sm">
            <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
              {resumoItens}
            </span>
            <span className="font-label text-label-md text-light-on-surface tabular-nums">
              {checklist.progresso.percentual}%
            </span>
          </div>
          <div className="w-full h-2 rounded-full bg-light-surface-container-high overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-state-change ease-state-change ${barColor}`}
              style={{ width: `${Math.min(100, Math.max(0, checklist.progresso.percentual))}%` }}
            />
          </div>
        </div>
      </div>

      {/* Footer Actions */}
      <footer className="flex items-center gap-gutter-sm pt-gutter-sm border-t border-light-surface-container">
        {isConcluido ? (
          <>
            <button
              type="button"
              onClick={() => onViewPdf(checklist)}
              className="flex-1 inline-flex items-center justify-center gap-gutter-xs rounded px-gutter-md py-gutter-sm bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary transition-colors duration-state-change ease-state-change"
            >
              <span
                className="material-symbols-outlined text-[18px] text-light-primary"
                aria-hidden="true"
              >
                picture_as_pdf
              </span>
              <span className="font-label text-label-lg">Visualizar PDF</span>
            </button>
            <button
              type="button"
              disabled={sharing}
              onClick={() => onShareLink(checklist)}
              aria-label="Compartilhar Link"
              className="inline-flex items-center justify-center gap-gutter-xs rounded px-gutter-sm py-gutter-sm bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary disabled:opacity-50 transition-colors duration-state-change ease-state-change"
            >
              <span
                className="material-symbols-outlined text-[18px] text-light-secondary"
                aria-hidden="true"
              >
                share
              </span>
            </button>
          </>
        ) : isLinkCliente ? (
          <>
            <button
              type="button"
              disabled={sharing}
              onClick={() => onShareLink(checklist)}
              className="flex-1 inline-flex items-center justify-center gap-gutter-xs rounded px-gutter-md py-gutter-sm bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary disabled:opacity-50 transition-colors duration-state-change ease-state-change"
            >
              <span
                className="material-symbols-outlined text-[18px] text-light-primary"
                aria-hidden="true"
              >
                share
              </span>
              <span className="font-label text-label-lg">Compartilhar Link</span>
            </button>
            <button
              type="button"
              onClick={() => onContinue(checklist)}
              className="inline-flex items-center justify-center gap-gutter-xs rounded px-gutter-md py-gutter-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary transition-colors duration-state-change ease-state-change"
            >
              <span className="font-label text-label-lg">Continuar</span>
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => onContinue(checklist)}
              className="flex-1 inline-flex items-center justify-center gap-gutter-xs rounded px-gutter-md py-gutter-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary active:scale-[0.99] transition-colors duration-state-change ease-state-change"
            >
              <span className="font-label text-label-lg">Continuar</span>
            </button>
            <button
              type="button"
              disabled={sharing}
              onClick={() => onShareLink(checklist)}
              aria-label="Compartilhar Link"
              className="inline-flex items-center justify-center gap-gutter-xs rounded px-gutter-sm py-gutter-sm bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary disabled:opacity-50 transition-colors duration-state-change ease-state-change"
            >
              <span
                className="material-symbols-outlined text-[18px] text-light-secondary"
                aria-hidden="true"
              >
                share
              </span>
            </button>
          </>
        )}
      </footer>
    </article>
  );
}

