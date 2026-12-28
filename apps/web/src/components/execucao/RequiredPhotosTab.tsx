import { useRef } from 'react';
import {
  isItemFotoObrigatoria,
  type CategoriaComItens,
  type ItemComFotos,
} from '@checklist/shared';

interface RequiredPhotosTabProps {
  categorias: CategoriaComItens[];
  editable: boolean;
  uploadingItemId: number | null;
  highlightedPendingIds: Set<number>;
  onUploadPhoto: (item: ItemComFotos, file: File, replaceExisting: boolean) => Promise<void>;
}

function getGuideDescription(descricao: string): string {
  const lower = descricao.toLowerCase();
  if (lower.includes('frente')) {
    return 'Posicione-se à frente do veículo mostrando capô, faróis e para-choque.';
  }
  if (lower.includes('traseira')) {
    return 'Enquadre toda a traseira do veículo incluindo placa e lanternas.';
  }
  if (lower.includes('esquerda')) {
    return 'Enquadre toda a lateral esquerda do veículo, incluindo rodas e retrovisor.';
  }
  if (lower.includes('direita')) {
    return 'Enquadre toda a lateral direita do veículo em local iluminado.';
  }
  if (lower.includes('painel') || lower.includes('odômetro') || lower.includes('odometro')) {
    return 'Ligue a ignição e fotografe o painel mostrando a quilometragem legível.';
  }
  if (lower.includes('porta-malas') || lower.includes('estepe')) {
    return 'Abra o porta-malas e registre o compartimento interno e o estepe.';
  }
  return 'Tire uma foto nítida em local iluminado para validação da vistoria.';
}

function AngleGuideIcon({ descricao }: { descricao: string }) {
  const lower = descricao.toLowerCase();

  if (lower.includes('esquerda')) {
    return (
      <svg
        viewBox="0 0 64 40"
        className="w-11 h-7 text-light-primary"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M56 26h-4l-5-10H25l-7 6h-8c-2 0-4 2-4 4v4h50v-4z" />
        <circle cx="46" cy="31" r="4.5" />
        <circle cx="18" cy="31" r="4.5" />
      </svg>
    );
  }

  if (lower.includes('direita')) {
    return (
      <svg
        viewBox="0 0 64 40"
        className="w-11 h-7 text-light-primary"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M8 26h4l5-10h22l7 6h8c2 0 4 2 4 4v4H8v-4z" />
        <circle cx="18" cy="31" r="4.5" />
        <circle cx="46" cy="31" r="4.5" />
      </svg>
    );
  }

  if (lower.includes('porta-malas') || lower.includes('estepe')) {
    return (
      <span className="material-symbols-outlined text-[28px] text-light-primary" aria-hidden="true">
        luggage
      </span>
    );
  }

  if (lower.includes('painel') || lower.includes('odômetro') || lower.includes('odometro')) {
    return (
      <span className="material-symbols-outlined text-[28px] text-light-primary" aria-hidden="true">
        speed
      </span>
    );
  }

  return (
    <span className="material-symbols-outlined text-[28px] text-light-primary" aria-hidden="true">
      directions_car
    </span>
  );
}

export function RequiredPhotosTab({
  categorias,
  editable,
  uploadingItemId,
  highlightedPendingIds,
  onUploadPhoto,
}: RequiredPhotosTabProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const activeTargetRef = useRef<{ item: ItemComFotos; replace: boolean } | null>(null);

  const requiredItems = categorias.flatMap((cat) =>
    cat.itens.filter((item) => isItemFotoObrigatoria(item)),
  );

  const totalRequired = requiredItems.length;
  const capturedCount = requiredItems.filter((item) => item.fotos.length > 0).length;
  const allCaptured = totalRequired > 0 && capturedCount === totalRequired;

  const triggerFilePicker = (item: ItemComFotos, replace: boolean) => {
    if (!editable) return;
    activeTargetRef.current = { item, replace };
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  };

  return (
    <section
      role="tabpanel"
      aria-label="Fotos Obrigatórias"
      className="flex flex-col gap-gutter-md"
    >
      {/* Hidden native camera/gallery file picker */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          const target = activeTargetRef.current;
          if (file && target) {
            void onUploadPhoto(target.item, file, target.replace);
          }
        }}
      />

      {/* Summary Header */}
      <div className="flex items-center justify-between gap-gutter-sm">
        <p className="font-body text-body-md text-light-on-surface-variant">
          Capture os {totalRequired} ângulos obrigatórios para validação da vistoria.
        </p>
        <span
          className={`font-label text-label-md rounded-full px-gutter-sm py-gutter-xs tabular-nums shrink-0 ${
            allCaptured
              ? 'text-on-status-success-bg bg-status-success-bg'
              : 'text-on-status-progress-bg bg-status-progress-bg'
          }`}
        >
          {capturedCount} de {totalRequired} fotos
        </span>
      </div>

      {totalRequired === 0 ? (
        <div className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-xl text-center">
          <p className="font-body text-body-md text-light-on-surface-variant">
            Nenhuma foto obrigatória configurada neste modelo de checklist.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-md">
          {requiredItems.map((item) => {
            const latestPhoto = item.fotos[item.fotos.length - 1];
            const isUploading = uploadingItemId === item.cod_item_categoria;
            const isHighlighted = highlightedPendingIds.has(item.cod_item_categoria);

            if (latestPhoto) {
              return (
                <article
                  key={item.cod_item_categoria}
                  className="rounded-md bg-status-success-bg border border-status-success p-gutter-md flex flex-col justify-between gap-gutter-md"
                >
                  <div className="flex items-start justify-between gap-gutter-sm">
                    <div className="flex items-center gap-gutter-sm min-w-0">
                      <span className="w-8 h-8 rounded-full bg-status-success text-on-status-success flex items-center justify-center shrink-0">
                        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                          check
                        </span>
                      </span>
                      <div className="flex flex-col min-w-0">
                        <h2 className="font-headline text-title-md text-on-status-success-bg truncate">
                          {item.descricao}
                        </h2>
                        <span className="font-body text-body-sm text-on-status-success-bg">
                          {isUploading ? 'Comprimindo e enviando...' : 'Foto capturada com sucesso'}
                        </span>
                      </div>
                    </div>

                    {editable && (
                      <button
                        type="button"
                        disabled={isUploading}
                        onClick={() => triggerFilePicker(item, true)}
                        className="inline-flex items-center gap-gutter-xs rounded px-gutter-sm py-gutter-xs bg-light-surface-container-lowest text-on-status-success-bg border border-status-success hover:bg-light-surface-container-low disabled:opacity-60 shrink-0 transition-colors duration-state-change ease-state-change"
                      >
                        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                          refresh
                        </span>
                        <span className="font-label text-label-md">Refazer</span>
                      </button>
                    )}
                  </div>

                  <div className="rounded overflow-hidden border border-status-success aspect-[4/3] bg-light-surface-container">
                    <img
                      src={latestPhoto.url ?? `/uploads/${latestPhoto.chave}`}
                      alt={`Foto obrigatória: ${item.descricao}`}
                      className="w-full h-full object-cover"
                    />
                  </div>
                </article>
              );
            }

            return (
              <article
                key={item.cod_item_categoria}
                className={`rounded-md bg-light-surface-container-lowest p-gutter-md flex flex-col justify-between gap-gutter-md transition-colors duration-state-change ease-state-change ${
                  isHighlighted
                    ? 'border-2 border-light-error ring-2 ring-light-error-container'
                    : 'border border-light-outline-variant'
                }`}
              >
                <div className="flex items-start gap-gutter-md">
                  <div className="w-14 h-14 rounded bg-light-surface-container-low border border-light-outline-variant flex items-center justify-center shrink-0">
                    <AngleGuideIcon descricao={item.descricao} />
                  </div>
                  <div className="flex flex-col gap-gutter-xs">
                    <div className="flex flex-wrap items-center gap-gutter-xs">
                      <h2 className="font-headline text-title-md text-light-on-surface">
                        {item.descricao}
                      </h2>
                      {isHighlighted && (
                        <span className="rounded px-gutter-xs py-[2px] bg-light-error-container text-light-on-error-container font-label text-label-sm">
                          Obrigatória
                        </span>
                      )}
                    </div>
                    <p className="font-body text-body-md text-light-on-surface-variant">
                      {getGuideDescription(item.descricao)}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!editable || isUploading}
                  onClick={() => triggerFilePicker(item, false)}
                  className="w-full inline-flex items-center justify-center gap-gutter-sm rounded px-gutter-md py-gutter-md bg-status-progress text-on-status-progress hover:bg-light-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary active:scale-[0.99] disabled:opacity-60 transition-colors duration-state-change ease-state-change"
                >
                  <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                    photo_camera
                  </span>
                  <span className="font-label text-label-lg">
                    {isUploading ? 'Comprimindo e enviando...' : 'Tirar Foto / Enviar'}
                  </span>
                </button>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

