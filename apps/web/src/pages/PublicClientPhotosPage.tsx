import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  ChecklistApiError,
  LIMITE_FOTOS_EXTRAS_CLIENTE,
  type FotoChecklist,
  type PublicChecklistView,
} from '@checklist/shared';
import { apiClient } from '../services/api';
import { compressChecklistPhotoWeb } from '../services/image-compression';
import { ToastBanner, type ToastState } from '../components/ui/ToastBanner';

type PublicPhotoItem = PublicChecklistView['itens_foto'][number];

function getClientHint(descricao: string): string {
  const lower = descricao.toLowerCase();
  if (lower.includes('frente')) {
    return 'Posicione-se à frente do veículo em um local iluminado mostrando capô, faróis e placa.';
  }
  if (lower.includes('traseira')) {
    return 'Enquadre toda a parte traseira do veículo mostrando placa e lanternas.';
  }
  if (lower.includes('direita')) {
    return 'Afaste-se cerca de 2 metros para mostrar toda a lateral direita do carro em um local iluminado.';
  }
  if (lower.includes('esquerda')) {
    return 'Afaste-se cerca de 2 metros para mostrar toda a lateral esquerda do carro em um local iluminado.';
  }
  if (lower.includes('avaria') || lower.includes('batida') || lower.includes('detalhe')) {
    return 'Aproxime o celular da área riscada ou amassada para que possamos avaliar o reparo com precisão.';
  }
  return 'Tire uma foto nítida em um ambiente bem iluminado para facilitar a avaliação da oficina.';
}

function ClientPhotoGuideIcon({ descricao }: { descricao: string }) {
  const lower = descricao.toLowerCase();

  if (lower.includes('avaria') || lower.includes('batida') || lower.includes('detalhe')) {
    return (
      <svg
        viewBox="0 0 48 48"
        className="w-9 h-9 text-light-primary"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <rect x="8" y="10" width="32" height="28" rx="4" strokeDasharray="4 3" />
        <path d="M24 17l3 6 6 1-4 4 1 6-6-3-6 3 1-6-4-4 6-1 3-6z" />
      </svg>
    );
  }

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

export function PublicClientPhotosPage() {
  const { token } = useParams();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const extraFileInputRef = useRef<HTMLInputElement | null>(null);
  const activeTargetRef = useRef<{ item: PublicPhotoItem; replace: boolean } | null>(null);

  const [data, setData] = useState<PublicChecklistView | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorState, setErrorState] = useState<{ title: string; message: string } | null>(
    null,
  );

  const [notes, setNotes] = useState('');
  const [uploadingItemId, setUploadingItemId] = useState<number | null>(null);
  const [uploadingExtra, setUploadingExtra] = useState(false);
  const [deletingExtraId, setDeletingExtraId] = useState<number | null>(null);
  const [extraDrafts, setExtraDrafts] = useState<Record<number, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [missingHighlightIds, setMissingHighlightIds] = useState<Set<number>>(new Set());
  const [toast, setToast] = useState<ToastState | null>(null);

  const showToast = useCallback((message: string, variant: 'success' | 'error' = 'success') => {
    setToast({ message, variant });
  }, []);

  const loadPublicChecklist = useCallback(
    async (silent = false) => {
      if (!token) {
        setErrorState({
          title: 'Link inválido',
          message: 'O endereço informado está incompleto. Solicite um novo link à oficina.',
        });
        setLoading(false);
        return;
      }

      if (!silent) {
        setLoading(true);
        setErrorState(null);
      }

      try {
        const view = await apiClient.publico.obterPorToken(token);
        setData(view);
        if (!silent && view.observacao) {
          setNotes(view.observacao);
        }
      } catch (err) {
        if (err instanceof ChecklistApiError && err.status === 404) {
          setErrorState({
            title: 'Link não encontrado',
            message:
              'Este link de envio de fotos não existe ou foi substituído. Solicite um novo link à oficina.',
          });
        } else {
          setErrorState({
            title: 'Não foi possível abrir o link',
            message:
              err instanceof Error
                ? err.message
                : 'Tente novamente em alguns instantes.',
          });
        }
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [token],
  );

  useEffect(() => {
    void loadPublicChecklist(false);
  }, [loadPublicChecklist]);

  const isExpired = Boolean(
    data?.expira_acesso_em &&
      new Date(data.expira_acesso_em).getTime() < Date.now() &&
      data.situacao === 'AGUARDANDO_CLIENTE',
  );

  const isFinalized =
    data?.situacao === 'CONCLUIDO' || data?.situacao === 'IMPORTADO';

  const canEdit = Boolean(data && data.situacao === 'AGUARDANDO_CLIENTE' && !isExpired);

  const triggerPicker = (item: PublicPhotoItem, replace: boolean) => {
    if (!canEdit) return;
    activeTargetRef.current = { item, replace };
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  };

  const handleUploadPhoto = async (
    item: PublicPhotoItem,
    rawFile: File,
    replace: boolean,
  ) => {
    if (!token || !canEdit) return;
    setUploadingItemId(item.cod_item_categoria);
    try {
      const compressed = await compressChecklistPhotoWeb(rawFile);

      if (replace && item.fotos.length > 0) {
        for (const oldPhoto of item.fotos) {
          await apiClient.publico.removerFoto(token, oldPhoto.cod_foto_checklist);
        }
      }

      await apiClient.publico.enviarFoto(token, {
        file: compressed,
        fileName: compressed.name || `cliente-${item.cod_item_categoria}.jpg`,
        cod_item_categoria: item.cod_item_categoria,
        descricao: item.descricao,
      });

      setMissingHighlightIds((prev) => {
        if (!prev.has(item.cod_item_categoria)) return prev;
        const next = new Set(prev);
        next.delete(item.cod_item_categoria);
        return next;
      });

      await loadPublicChecklist(true);
      showToast('Foto adicionada com sucesso!');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Não foi possível enviar a foto.',
        'error',
      );
    } finally {
      setUploadingItemId(null);
    }
  };

  const handleUploadExtraPhoto = async (rawFile: File) => {
    if (!token || !data || !canEdit) return;
    const limite = data.limite_fotos_extras ?? LIMITE_FOTOS_EXTRAS_CLIENTE;
    if ((data.fotos_livres?.length ?? 0) >= limite) {
      showToast(`Limite máximo de ${limite} fotos adicionais atingido.`, 'error');
      return;
    }

    setUploadingExtra(true);
    try {
      const compressed = await compressChecklistPhotoWeb(rawFile);
      await apiClient.publico.enviarFoto(token, {
        file: compressed,
        fileName: compressed.name || `extra-${Date.now()}.jpg`,
        cod_item_categoria: null,
        descricao: '',
      });
      await loadPublicChecklist(true);
      showToast('Foto adicional enviada com sucesso!');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Não foi possível enviar a foto adicional.',
        'error',
      );
    } finally {
      setUploadingExtra(false);
    }
  };

  const handleUpdateExtraDescription = async (foto: FotoChecklist, descricao: string) => {
    if (!token || !canEdit) return;
    try {
      await apiClient.publico.atualizarFoto(token, foto.cod_foto_checklist, {
        descricao: descricao || null,
      });
      await loadPublicChecklist(true);
      showToast('Observação da foto salva.');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Não foi possível salvar a observação.',
        'error',
      );
    }
  };

  const handleDeleteExtraPhoto = async (foto: FotoChecklist) => {
    if (!token || !canEdit) return;
    setDeletingExtraId(foto.cod_foto_checklist);
    try {
      await apiClient.publico.removerFoto(token, foto.cod_foto_checklist);
      await loadPublicChecklist(true);
      showToast('Foto adicional removida.');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Não foi possível remover a foto.',
        'error',
      );
    } finally {
      setDeletingExtraId(null);
    }
  };

  const handleFinalize = async () => {
    if (!token || !data || !canEdit) return;

    // Verifica se todas as fotos obrigatórias foram enviadas
    const missing = data.itens_foto.filter((item) => item.fotos.length === 0);
    if (missing.length > 0) {
      setMissingHighlightIds(new Set(missing.map((m) => m.cod_item_categoria)));
      showToast(
        `Envie ${missing.length === 1 ? 'a foto pendente' : `as ${missing.length} fotos pendentes`} antes de finalizar.`,
        'error',
      );
      return;
    }

    setSubmitting(true);
    try {
      const finalizedView = await apiClient.publico.finalizar(token, {
        observacao: notes.trim() || null,
      });
      setData(finalizedView);
      setMissingHighlightIds(new Set());
      showToast('Fotos enviadas para a oficina com sucesso!');
    } catch (err) {
      showToast(
        err instanceof Error
          ? err.message
          : 'Não foi possível concluir o envio das fotos.',
        'error',
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-light-surface flex flex-col">
        <div className="h-36 bg-light-surface-container-lowest border-b border-light-outline-variant animate-pulse" />
        <main className="max-w-5xl w-full mx-auto px-page-margin lg:px-gutter-xl py-gutter-lg grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-md">
          {[0, 1, 2].map((idx) => (
            <div
              key={idx}
              className="h-64 rounded-md bg-light-surface-container-lowest border border-light-outline-variant animate-pulse"
            />
          ))}
        </main>
      </div>
    );
  }

  if (errorState || !data) {
    return (
      <div className="min-h-screen bg-light-surface flex items-center justify-center p-gutter-lg">
        <div className="max-w-md w-full rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-xl text-center flex flex-col items-center gap-gutter-md">
          <div className="w-12 h-12 rounded-full bg-light-error-container text-light-error flex items-center justify-center">
            <span className="material-symbols-outlined text-[26px]" aria-hidden="true">
              link_off
            </span>
          </div>
          <h1 className="font-headline text-headline-md text-light-on-surface">
            {errorState?.title ?? 'Link indisponível'}
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            {errorState?.message ?? 'Solicite um novo link à oficina.'}
          </p>
        </div>
      </div>
    );
  }

  const totalPhotos = data.itens_foto.length;
  const donePhotos = data.itens_foto.filter((item) => item.fotos.length > 0).length;
  const allUploaded = totalPhotos > 0 && donePhotos === totalPhotos;
  const fotosExtras = data.fotos_livres ?? [];
  const limiteExtras = data.limite_fotos_extras ?? LIMITE_FOTOS_EXTRAS_CLIENTE;
  const atingiuLimiteExtras = fotosExtras.length >= limiteExtras;

  return (
    <div className="min-h-screen flex flex-col bg-light-surface">
      {/* Hidden native camera/gallery file pickers */}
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
            void handleUploadPhoto(target.item, file, target.replace);
          }
        }}
      />
      <input
        ref={extraFileInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            void handleUploadExtraPhoto(file);
          }
        }}
      />

      {/* Workshop Branding & Welcoming Header */}
      <header className="bg-light-surface-container-lowest border-b border-light-outline-variant">
        <div className="max-w-md md:max-w-3xl lg:max-w-5xl mx-auto px-page-margin md:px-gutter-lg lg:px-gutter-xl py-gutter-lg flex flex-col gap-gutter-md">
          {/* Top Row: Workshop Brand + Desktop Vehicle Pill & Progress Pill */}
          <div className="flex items-center justify-between gap-gutter-sm lg:gap-gutter-md">
            <div className="flex items-center gap-gutter-sm">
              <div className="w-9 h-9 lg:w-10 lg:h-10 rounded bg-light-primary text-light-on-primary flex items-center justify-center shrink-0">
                <span
                  className="material-symbols-outlined text-[20px] lg:text-[22px]"
                  aria-hidden="true"
                >
                  directions_car
                </span>
              </div>
              <div className="flex flex-col">
                <span className="font-headline text-title-md lg:text-title-lg text-light-on-surface leading-tight">
                  {data.oficina_nome}
                </span>
                <span className="font-body text-body-sm text-light-on-surface-variant">
                  Orçamento Digital Sem Login
                </span>
              </div>
            </div>

            <div className="flex items-center gap-gutter-md">
              {/* Desktop Vehicle Info Pill */}
              <div className="hidden lg:flex rounded bg-light-surface-container-low border border-light-outline-variant px-gutter-md py-gutter-sm items-center gap-gutter-sm">
                <span
                  className="material-symbols-outlined text-[20px] text-light-primary shrink-0"
                  aria-hidden="true"
                >
                  commute
                </span>
                <p className="font-body text-body-md text-light-on-surface">
                  Veículo:{' '}
                  <span className="font-label text-label-lg text-light-on-surface">
                    {data.veiculo_modelo}
                  </span>{' '}
                  • Placa:{' '}
                  <span className="font-mono text-mono-md text-light-primary">
                    {data.veiculo_placa}
                  </span>
                </p>
              </div>

              <span
                className={`inline-flex items-center gap-gutter-xs rounded-full px-gutter-sm lg:px-gutter-md py-gutter-xs shrink-0 ${
                  allUploaded || isFinalized
                    ? 'bg-status-success-bg text-on-status-success-bg'
                    : 'bg-status-info-bg text-on-status-info-bg'
                }`}
              >
                <span className="font-label text-label-md tabular-nums">
                  {donePhotos} de {totalPhotos} fotos
                </span>
              </span>
            </div>
          </div>

          {/* Welcoming Title + Mobile/Tablet Vehicle Info */}
          <div className="flex flex-col gap-gutter-sm">
            <h1 className="font-headline text-headline-md lg:text-headline-lg text-light-on-surface text-balance">
              {isFinalized
                ? 'Obrigado! Suas fotos já foram recebidas pela oficina'
                : 'Olá! Precisamos de algumas fotos do seu veículo'}
            </h1>

            <div className="lg:hidden rounded bg-light-surface-container-low border border-light-outline-variant px-gutter-md py-gutter-sm flex items-center gap-gutter-sm">
              <span
                className="material-symbols-outlined text-[20px] text-light-primary shrink-0"
                aria-hidden="true"
              >
                commute
              </span>
              <p className="font-body text-body-md text-light-on-surface">
                Veículo:{' '}
                <span className="font-label text-label-lg text-light-on-surface">
                  {data.veiculo_modelo}
                </span>{' '}
                • Placa:{' '}
                <span className="font-mono text-mono-md text-light-primary">
                  {data.veiculo_placa}
                </span>
              </p>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main
        className={`flex-1 w-full max-w-md md:max-w-3xl lg:max-w-5xl mx-auto px-page-margin md:px-gutter-lg lg:px-gutter-xl py-gutter-lg lg:py-gutter-xl flex flex-col gap-gutter-md lg:gap-gutter-lg ${
          canEdit ? 'pb-28 lg:pb-gutter-xl' : ''
        }`}
      >
        {/* Finalized Confirmation Banner */}
        {isFinalized && (
          <section
            role="status"
            className="rounded-md bg-status-success-bg border border-status-success p-gutter-md lg:p-gutter-lg flex items-start gap-gutter-md"
          >
            <span className="w-10 h-10 rounded-full bg-status-success text-on-status-success flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                check_circle
              </span>
            </span>
            <div className="flex flex-col gap-gutter-xs">
              <h2 className="font-headline text-title-md text-on-status-success-bg">
                Envio concluído com sucesso!
              </h2>
              <p className="font-body text-body-md text-on-status-success-bg">
                A equipe da <strong>{data.oficina_nome}</strong> já recebeu as fotos do seu{' '}
                <strong>{data.veiculo_modelo}</strong>. Este link foi finalizado e não aceita mais
                alterações.
              </p>
            </div>
          </section>
        )}

        {/* Expired Banner */}
        {isExpired && (
          <section
            role="alert"
            className="rounded-md bg-status-warning-bg border border-status-warning p-gutter-md flex items-center gap-gutter-sm text-on-status-warning-bg"
          >
            <span className="material-symbols-outlined text-[22px] shrink-0" aria-hidden="true">
              schedule
            </span>
            <p className="font-body text-body-md">
              O prazo deste link expirou. Entre em contato com a oficina para receber um novo link.
            </p>
          </section>
        )}

        {/* Step-by-Step Photo Cards (1 col mobile, 2 cols tablet, 3 cols desktop) */}
        <section
          aria-label="Fotos solicitadas"
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-md items-stretch"
        >
          {data.itens_foto.map((item) => {
            const latestPhoto = item.fotos[item.fotos.length - 1];
            const isUploading = uploadingItemId === item.cod_item_categoria;
            const isHighlighted = missingHighlightIds.has(item.cod_item_categoria);

            if (latestPhoto) {
              return (
                <article
                  key={item.cod_item_categoria}
                  className="h-full rounded-md bg-status-success-bg border border-status-success p-gutter-md flex flex-col justify-between gap-gutter-md transition-colors duration-state-change ease-state-change"
                >
                  <div className="flex items-start justify-between gap-gutter-sm">
                    <div className="flex items-center gap-gutter-sm min-w-0">
                      <span className="w-8 h-8 rounded-full bg-status-success text-on-status-success flex items-center justify-center shrink-0">
                        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                          check
                        </span>
                      </span>
                      <div className="flex flex-col min-w-0">
                        <h2 className="font-headline text-title-md text-on-status-success-bg">
                          {item.descricao}
                        </h2>
                        <span className="font-body text-body-sm text-on-status-success-bg">
                          {isUploading
                            ? 'Comprimindo e enviando...'
                            : 'Foto enviada com sucesso'}
                        </span>
                      </div>
                    </div>

                    {canEdit && (
                      <button
                        type="button"
                        disabled={isUploading}
                        onClick={() => triggerPicker(item, true)}
                        className="inline-flex items-center gap-gutter-xs rounded px-gutter-sm py-gutter-xs bg-light-surface-container-lowest text-on-status-success-bg border border-status-success hover:bg-light-surface-container-low disabled:opacity-60 transition-colors duration-state-change ease-state-change shrink-0"
                      >
                        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                          refresh
                        </span>
                        <span className="font-label text-label-md">Trocar</span>
                      </button>
                    )}
                  </div>

                  <div className="rounded overflow-hidden border border-status-success aspect-[4/3] bg-light-surface-container">
                    <img
                      src={latestPhoto.url ?? `/uploads/${latestPhoto.chave}`}
                      alt={`Foto enviada: ${item.descricao}`}
                      className="w-full h-full object-cover"
                    />
                  </div>
                </article>
              );
            }

            return (
              <article
                key={item.cod_item_categoria}
                className={`h-full rounded-md bg-light-surface-container-lowest p-gutter-md flex flex-col justify-between gap-gutter-md transition-colors duration-state-change ease-state-change ${
                  isHighlighted
                    ? 'border-2 border-light-error ring-2 ring-light-error-container'
                    : 'border border-light-outline-variant'
                }`}
              >
                <div className="flex lg:flex-col items-start gap-gutter-md">
                  <div className="w-14 h-14 rounded bg-light-surface-container-low border border-light-outline-variant flex items-center justify-center shrink-0">
                    <ClientPhotoGuideIcon descricao={item.descricao} />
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
                    <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
                      {getClientHint(item.descricao)}
                    </p>
                  </div>
                </div>

                {canEdit && (
                  <button
                    type="button"
                    disabled={isUploading}
                    onClick={() => triggerPicker(item, false)}
                    className="w-full inline-flex items-center justify-center gap-gutter-sm rounded px-gutter-md py-gutter-md bg-status-progress text-on-status-progress hover:bg-light-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary active:scale-[0.99] disabled:opacity-60 transition-colors duration-state-change ease-state-change"
                  >
                    <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                      photo_camera
                    </span>
                    <span className="font-label text-label-lg">
                      {isUploading ? 'Comprimindo e enviando...' : 'Tirar Foto / Enviar'}
                    </span>
                  </button>
                )}
              </article>
            );
          })}
        </section>

        {/* Optional Extra / Damage Photos Section (max 5 — does not block ) */}
        {(canEdit || fotosExtras.length > 0) && (
          <section
            aria-label="Fotos adicionais e avarias"
            className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md lg:p-gutter-lg flex flex-col gap-gutter-md"
          >
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
              <div className="flex flex-col gap-gutter-xs">
                <div className="flex items-center gap-gutter-sm">
                  <span
                    className="material-symbols-outlined text-[20px] text-light-primary"
                    aria-hidden="true"
                  >
                    add_a_photo
                  </span>
                  <h2 className="font-headline text-title-md text-light-on-surface">
                    Fotos adicionais / avarias{' '}
                    <span className="font-body text-body-sm text-light-on-surface-variant">
                      (opcional)
                    </span>
                  </h2>
                </div>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Deseja mostrar algum risco, amassado ou detalhe extra? Você pode incluir até{' '}
                  {limiteExtras} fotos adicionais.
                </p>
              </div>

              <span
                className={`inline-flex items-center rounded-full px-gutter-sm py-gutter-xs font-label text-label-md tabular-nums shrink-0 ${
                  atingiuLimiteExtras
                    ? 'bg-status-warning-bg text-on-status-warning-bg'
                    : 'bg-badge-neutral-bg text-on-badge-neutral-bg'
                }`}
              >
                {fotosExtras.length} de {limiteExtras} fotos extras
              </span>
            </div>

            {canEdit && (
              <div className="flex flex-wrap items-center gap-gutter-sm">
                <button
                  type="button"
                  disabled={uploadingExtra || atingiuLimiteExtras}
                  onClick={() => {
                    if (extraFileInputRef.current) {
                      extraFileInputRef.current.value = '';
                      extraFileInputRef.current.click();
                    }
                  }}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-gutter-sm rounded px-gutter-md py-gutter-sm bg-light-surface-container-low text-light-primary border border-light-outline-variant hover:bg-light-surface-container disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-state-change ease-state-change"
                >
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                    add_a_photo
                  </span>
                  <span className="font-label text-label-lg">
                    {uploadingExtra
                      ? 'Comprimindo e enviando...'
                      : atingiuLimiteExtras
                        ? `Limite de ${limiteExtras} fotos adicionais atingido`
                        : '+ Adicionar Foto Extra / Avaria'}
                  </span>
                </button>
              </div>
            )}

            {fotosExtras.length > 0 && (
              <div className="flex flex-col gap-gutter-sm">
                {fotosExtras.map((foto) => {
                  const draftVal = extraDrafts[foto.cod_foto_checklist] ?? foto.descricao ?? '';
                  const isDeleting = deletingExtraId === foto.cod_foto_checklist;

                  const handleSaveDesc = async () => {
                    const trimmed = draftVal.trim();
                    if ((foto.descricao ?? '') === trimmed) return;
                    await handleUpdateExtraDescription(foto, trimmed);
                  };

                  return (
                    <article
                      key={foto.cod_foto_checklist}
                      className="rounded-md bg-light-surface border border-light-outline-variant p-gutter-sm flex flex-col sm:flex-row items-stretch sm:items-center gap-gutter-md"
                    >
                      <img
                        src={foto.url ?? `/uploads/${foto.chave}`}
                        alt={foto.descricao ?? 'Foto adicional enviada pelo cliente'}
                        className="w-full sm:w-28 h-40 sm:h-24 object-cover rounded shrink-0 bg-light-surface-container"
                      />

                      <div className="flex-1 flex flex-col gap-gutter-xs">
                        <label
                          htmlFor={`client-extra-note-${foto.cod_foto_checklist}`}
                          className="font-label text-label-md text-light-on-surface-variant"
                        >
                          Observação da foto (opcional)
                        </label>
                        <div className="flex items-center gap-gutter-sm">
                          <input
                            id={`client-extra-note-${foto.cod_foto_checklist}`}
                            type="text"
                            disabled={!canEdit}
                            value={draftVal}
                            onChange={(e) =>
                              setExtraDrafts((prev) => ({
                                ...prev,
                                [foto.cod_foto_checklist]: e.target.value,
                              }))
                            }
                            onBlur={() => void handleSaveDesc()}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') e.currentTarget.blur();
                            }}
                            placeholder="Ex.: Risco na porta traseira esquerda..."
                            className="flex-1 min-w-0 rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-sm font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary disabled:opacity-70 disabled:bg-light-surface-container-low"
                          />

                          {canEdit && (
                            <button
                              type="button"
                              disabled={isDeleting}
                              onClick={() => void handleDeleteExtraPhoto(foto)}
                              aria-label="Excluir foto adicional"
                              className="inline-flex items-center justify-center w-10 h-10 rounded text-light-error hover:bg-light-error-container disabled:opacity-50 transition-colors duration-state-change ease-state-change shrink-0"
                            >
                              <span
                                className="material-symbols-outlined text-[20px]"
                                aria-hidden="true"
                              >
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
        )}

        {/* Optional Additional Notes + Desktop Submit Row */}
        {(canEdit || (data.observacao && data.observacao.trim().length > 0)) && (
          <section className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md lg:p-gutter-lg flex flex-col lg:flex-row lg:items-end justify-between gap-gutter-md lg:gap-gutter-lg">
            <div className="flex-1 flex flex-col gap-gutter-xs">
              <label
                htmlFor="client-notes"
                className="font-label text-label-lg text-light-on-surface"
              >
                Observações adicionais{' '}
                <span className="font-body text-body-sm text-light-on-surface-variant">
                  (opcional)
                </span>
              </label>
              <textarea
                id="client-notes"
                rows={2}
                disabled={!canEdit}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Ex.: O para-choque também está um pouco solto do lado direito..."
                className="w-full rounded border border-light-outline-variant bg-light-surface px-gutter-sm py-gutter-sm font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary disabled:opacity-70 disabled:bg-light-surface-container-low"
              />
            </div>

            {canEdit && (
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleFinalize()}
                className="hidden lg:inline-flex items-center justify-center gap-gutter-sm rounded px-gutter-xl py-gutter-md bg-light-primary text-light-on-primary hover:bg-light-primary-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary active:scale-[0.99] disabled:opacity-60 shrink-0 transition-colors duration-state-change ease-state-change"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  send
                </span>
                <span className="font-label text-label-lg">
                  {submitting ? 'Enviando...' : 'Enviar Fotos para a Oficina'}
                </span>
              </button>
            )}
          </section>
        )}
      </main>

      {/* Fixed Bottom Action Bar (Mobile & Tablet) */}
      {canEdit && (
        <footer className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-light-surface-container-lowest border-t border-light-outline-variant">
          <div className="max-w-md md:max-w-3xl mx-auto px-page-margin md:px-gutter-lg py-gutter-md">
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleFinalize()}
              className="w-full inline-flex items-center justify-center gap-gutter-sm rounded px-gutter-md py-gutter-md bg-light-primary text-light-on-primary hover:bg-light-primary-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary active:scale-[0.99] disabled:opacity-60 transition-colors duration-state-change ease-state-change"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                send
              </span>
              <span className="font-label text-label-lg">
                {submitting ? 'Enviando...' : 'Enviar Fotos para a Oficina'}
              </span>
            </button>
          </div>
        </footer>
      )}

      {/* Toast Notification */}
      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}

