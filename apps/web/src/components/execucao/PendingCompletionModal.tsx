import type { ItemPendenteFoto, ItemPendenteResposta } from '@checklist/shared';

interface PendingCompletionModalProps {
  pendentesFoto: ItemPendenteFoto[];
  pendentesResposta: ItemPendenteResposta[];
  onClose: () => void;
  onGoToRequiredPhotos: () => void;
  onGoToInspectionItems: () => void;
}

export function PendingCompletionModal({
  pendentesFoto,
  pendentesResposta,
  onClose,
  onGoToRequiredPhotos,
  onGoToInspectionItems,
}: PendingCompletionModalProps) {
  if (pendentesFoto.length === 0 && pendentesResposta.length === 0) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pending-completion-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-light-on-surface/50 p-gutter-md"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[85vh] overflow-y-auto rounded-md bg-light-surface-container-lowest border border-light-error p-gutter-lg flex flex-col gap-gutter-md"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-gutter-sm">
          <div className="w-10 h-10 rounded-full bg-light-error-container text-light-error flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
              warning
            </span>
          </div>
          <div className="flex-1">
            <h2
              id="pending-completion-modal-title"
              className="font-headline text-title-lg text-light-on-surface"
            >
              Pendências para concluir o checklist
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Complete os itens obrigatórios e fotos pendentes abaixo antes de finalizar a
              vistoria.
            </p>
          </div>
        </div>

        {pendentesResposta.length > 0 && (
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface">
              Itens sem resposta ({pendentesResposta.length})
            </span>
            <ul className="rounded bg-light-surface-container-low border border-light-outline-variant divide-y divide-light-surface-container max-h-44 overflow-y-auto">
              {pendentesResposta.map((p) => (
                <li
                  key={`resp-${p.cod_item_categoria}`}
                  className="px-gutter-md py-gutter-sm flex items-center gap-gutter-sm"
                >
                  <span
                    className="material-symbols-outlined text-[18px] text-status-warning shrink-0"
                    aria-hidden="true"
                  >
                    fact_check
                  </span>
                  <div className="flex flex-col">
                    <span className="font-label text-label-md text-light-on-surface">
                      {p.descricao}
                    </span>
                    <span className="font-body text-body-sm text-light-on-surface-variant">
                      {p.categoria_titulo}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}

        {pendentesFoto.length > 0 && (
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface">
              Fotos obrigatórias pendentes ({pendentesFoto.length})
            </span>
            <ul className="rounded bg-light-surface-container-low border border-light-outline-variant divide-y divide-light-surface-container max-h-44 overflow-y-auto">
              {pendentesFoto.map((p) => (
                <li
                  key={`foto-${p.cod_item_categoria}`}
                  className="px-gutter-md py-gutter-sm flex items-center gap-gutter-sm"
                >
                  <span
                    className="material-symbols-outlined text-[18px] text-light-error shrink-0"
                    aria-hidden="true"
                  >
                    photo_camera
                  </span>
                  <div className="flex flex-col">
                    <span className="font-label text-label-md text-light-on-surface">
                      {p.descricao}
                    </span>
                    <span className="font-body text-body-sm text-light-on-surface-variant">
                      {p.categoria_titulo}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-end gap-gutter-sm pt-gutter-xs border-t border-light-surface-container">
          <button
            type="button"
            onClick={onClose}
            className="rounded px-gutter-md py-gutter-sm bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low font-label text-label-lg"
          >
            Fechar
          </button>
          {pendentesResposta.length > 0 && (
            <button
              type="button"
              onClick={onGoToInspectionItems}
              className="inline-flex items-center gap-gutter-xs rounded px-gutter-md py-gutter-sm bg-light-surface-container-low text-light-primary border border-light-outline-variant hover:bg-light-surface-container font-label text-label-lg"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                fact_check
              </span>
              Ir para Itens
            </button>
          )}
          {pendentesFoto.length > 0 && (
            <button
              type="button"
              onClick={onGoToRequiredPhotos}
              className="inline-flex items-center gap-gutter-xs rounded px-gutter-md py-gutter-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                photo_camera
              </span>
              Ir para Fotos
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

