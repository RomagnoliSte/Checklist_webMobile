import { useRef, useState } from 'react';
import type { FotoChecklist } from '@checklist/shared';

interface FreePhotosTabProps {
  fotosLivres: FotoChecklist[];
  editable: boolean;
  uploadingFree: boolean;
  deletingPhotoId: number | null;
  onAddFreePhoto: (file: File) => Promise<void>;
  onUpdateDescription: (foto: FotoChecklist, descricao: string) => Promise<void>;
  onDeletePhoto: (foto: FotoChecklist) => Promise<void>;
}

export function FreePhotosTab({
  fotosLivres,
  editable,
  uploadingFree,
  deletingPhotoId,
  onAddFreePhoto,
  onUpdateDescription,
  onDeletePhoto,
}: FreePhotosTabProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [drafts, setDrafts] = useState<Record<number, string>>({});

  return (
    <section
      role="tabpanel"
      aria-label="Fotos Livres e Avarias"
      className="flex flex-col gap-gutter-md"
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            void onAddFreePhoto(file);
          }
        }}
      />

      <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
        <button
          type="button"
          disabled={!editable || uploadingFree}
          onClick={() => {
            if (fileInputRef.current) {
              fileInputRef.current.value = '';
              fileInputRef.current.click();
            }
          }}
          className="w-full sm:w-auto self-start inline-flex items-center justify-center gap-gutter-sm rounded px-gutter-md py-gutter-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary disabled:opacity-60 transition-colors duration-state-change ease-state-change"
        >
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
            add_a_photo
          </span>
          <span className="font-label text-label-lg">
            {uploadingFree
              ? 'Comprimindo e enviando...'
              : '+ Adicionar Foto de Avaria/Detalhe'}
          </span>
        </button>

        <span className="font-body text-body-sm text-light-on-surface-variant">
          Fotos livres são opcionais e não bloqueiam a conclusão.
        </span>
      </div>

      {fotosLivres.length === 0 ? (
        <div className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-xl text-center flex flex-col items-center gap-gutter-sm">
          <span
            className="material-symbols-outlined text-[36px] text-light-secondary"
            aria-hidden="true"
          >
            add_photo_alternate
          </span>
          <h2 className="font-headline text-title-md text-light-on-surface">
            Nenhuma foto de avaria registrada
          </h2>
          <p className="font-body text-body-md text-light-on-surface-variant max-w-md">
            Use o botão acima para fotografar riscos, amassados, pertences ou qualquer detalhe
            adicional do veículo.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-gutter-sm">
          {fotosLivres.map((foto) => {
            const noteVal = drafts[foto.cod_foto_checklist] ?? foto.descricao ?? '';
            const isDeleting = deletingPhotoId === foto.cod_foto_checklist;

            const handleSave = async () => {
              const trimmed = noteVal.trim();
              if ((foto.descricao ?? '') === trimmed) return;
              await onUpdateDescription(foto, trimmed);
            };

            return (
              <article
                key={foto.cod_foto_checklist}
                className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-sm flex flex-col sm:flex-row items-stretch sm:items-center gap-gutter-md"
              >
                <img
                  src={foto.url ?? `/uploads/${foto.chave}`}
                  alt={foto.descricao ?? 'Foto de avaria'}
                  className="w-full sm:w-28 h-40 sm:h-24 object-cover rounded shrink-0 bg-light-surface-container"
                />

                <div className="flex-1 flex flex-col gap-gutter-xs">
                  <label
                    htmlFor={`free-note-${foto.cod_foto_checklist}`}
                    className="font-label text-label-md text-light-on-surface-variant"
                  >
                    Observação da avaria
                  </label>
                  <div className="flex items-center gap-gutter-sm">
                    <input
                      id={`free-note-${foto.cod_foto_checklist}`}
                      type="text"
                      disabled={!editable}
                      value={noteVal}
                      onChange={(e) =>
                        setDrafts((prev) => ({
                          ...prev,
                          [foto.cod_foto_checklist]: e.target.value,
                        }))
                      }
                      onBlur={() => void handleSave()}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') e.currentTarget.blur();
                      }}
                      placeholder="Descreva o risco, amassado ou detalhe registrado..."
                      className="flex-1 min-w-0 rounded border border-light-outline-variant bg-light-surface px-gutter-sm py-gutter-sm font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary disabled:opacity-60"
                    />

                    {editable && (
                      <button
                        type="button"
                        disabled={isDeleting}
                        onClick={() => void onDeletePhoto(foto)}
                        aria-label="Excluir foto de avaria"
                        className="inline-flex items-center justify-center w-10 h-10 rounded text-light-error hover:bg-light-error-container disabled:opacity-50 transition-colors duration-state-change ease-state-change shrink-0"
                      >
                        <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                          delete
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

