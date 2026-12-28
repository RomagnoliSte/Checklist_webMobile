import { useEffect, useState } from 'react';
import type { ChecklistDetalhado, ChecklistResumoCard } from '@checklist/shared';
import { apiClient } from '../../services/api';
import { FinalidadeBadge, SituacaoBadge } from '../ui/StatusBadge';

interface PdfPreviewModalProps {
  checklist: ChecklistResumoCard | null;
  onClose: () => void;
}

export function PdfPreviewModal({ checklist, onClose }: PdfPreviewModalProps) {
  const [detalhe, setDetalhe] = useState<ChecklistDetalhado | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!checklist) {
      setDetalhe(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    apiClient.checklists
      .obter(checklist.cod_checklist)
      .then((res) => {
        if (!cancelled) setDetalhe(res);
      })
      .catch(() => {
        if (!cancelled) setDetalhe(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [checklist]);

  if (!checklist) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdf-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-light-on-surface/50 p-gutter-md"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[88vh] overflow-y-auto rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-md"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-gutter-md border-b border-light-surface-container pb-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <h2
              id="pdf-modal-title"
              className="font-headline text-title-lg text-light-on-surface"
            >
              Relatório de Vistoria #{checklist.cod_checklist}
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              {checklist.veiculo_modelo} •{' '}
              <span className="font-mono text-mono-md text-light-on-surface">
                {checklist.veiculo_placa}
              </span>{' '}
              • {checklist.cliente_nome}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar relatório"
            className="inline-flex items-center justify-center w-9 h-9 rounded text-light-on-surface-variant hover:bg-light-surface-container-low"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              close
            </span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm">
          <FinalidadeBadge finalidade={checklist.finalidade} />
          <SituacaoBadge situacao={checklist.situacao} />
          {checklist.cod_os && (
            <span className="font-mono text-mono-sm text-light-on-surface-variant">
              OS #{checklist.cod_os}
            </span>
          )}
          {detalhe?.km_atual != null && (
            <span className="font-mono text-mono-sm text-light-on-surface-variant">
              KM {detalhe.km_atual.toLocaleString('pt-BR')}
            </span>
          )}
        </div>

        {loading ? (
          <div className="py-gutter-xl text-center font-body text-body-md text-light-on-surface-variant">
            Carregando detalhes da vistoria...
          </div>
        ) : detalhe ? (
          <div className="flex flex-col gap-gutter-md">
            {detalhe.categorias.map((cat) => (
              <div
                key={cat.cod_categoria_checklist}
                className="rounded border border-light-outline-variant overflow-hidden"
              >
                <div className="bg-light-surface-container-low px-gutter-md py-gutter-sm border-b border-light-outline-variant">
                  <span className="font-headline text-title-md text-light-on-surface">
                    {cat.titulo}
                  </span>
                </div>
                <ul className="divide-y divide-light-surface-container">
                  {cat.itens.map((item) => (
                    <li
                      key={item.cod_item_categoria}
                      className="px-gutter-md py-gutter-sm flex items-center justify-between gap-gutter-sm"
                    >
                      <span className="font-body text-body-md text-light-on-surface">
                        {item.descricao}
                      </span>
                      <span className="font-label text-label-md text-light-on-surface-variant shrink-0">
                        {item.tipo_resposta === 'FOTO'
                          ? `${item.fotos.length} foto(s)`
                          : (item.resposta ?? 'Pendente')}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        ) : (
          <p className="font-body text-body-md text-light-on-surface-variant">
            Não foi possível carregar os itens detalhados.
          </p>
        )}

        <div className="flex items-center justify-end gap-gutter-sm pt-gutter-md border-t border-light-surface-container">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center justify-center rounded px-gutter-md py-gutter-sm bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low font-label text-label-lg"
          >
            Fechar
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center justify-center gap-gutter-xs rounded px-gutter-md py-gutter-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              print
            </span>
            Imprimir / Salvar PDF
          </button>
        </div>
      </div>
    </div>
  );
}

