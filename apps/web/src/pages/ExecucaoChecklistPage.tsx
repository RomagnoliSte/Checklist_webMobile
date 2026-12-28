import { Link, useNavigate, useParams } from 'react-router-dom';
import { NIVEIS_COMBUSTIVEL } from '@checklist/shared';
import { useChecklistExecution } from '../hooks/useChecklistExecution';
import { ExecutionHeader } from '../components/execucao/ExecutionHeader';
import { InspectionItemsTab } from '../components/execucao/InspectionItemsTab';
import { RequiredPhotosTab } from '../components/execucao/RequiredPhotosTab';
import { FreePhotosTab } from '../components/execucao/FreePhotosTab';
import { PendingCompletionModal } from '../components/execucao/PendingCompletionModal';
import { ToastBanner } from '../components/ui/ToastBanner';

export function ExecucaoChecklistPage() {
  const { codChecklist } = useParams();
  const navigate = useNavigate();
  const {
    checklist,
    loading,
    errorMsg,
    editable,
    activeTab,
    setActiveTab,
    savingItemId,
    uploadingItemId,
    uploadingFree,
    deletingPhotoId,
    finishing,
    kmDraft,
    setKmDraft,
    obsGeralDraft,
    setObsGeralDraft,
    pendentesFoto,
    pendentesResposta,
    clearPendingModal,
    highlightedPendingIds,
    highlightedAnswerIds,
    toast,
    dismissToast,
    handleSaveHeaderField,
    handleRevokeLink,
    handleCancelChecklist,
    handleResponderItem,
    handleAddCategory,
    handleRenameCategory,
    handleDeleteCategory,
    handleAddItem,
    handleDeleteItem,
    handleUploadRequiredPhoto,
    handleAddFreePhoto,
    handleUpdateFreePhotoDescription,
    handleDeleteFreePhoto,
    handleFinish,
  } = useChecklistExecution(Number(codChecklist));

  if (loading) {
    return (
      <div className="min-h-screen bg-light-surface flex flex-col">
        <div className="h-20 bg-light-surface-container-lowest border-b border-light-outline-variant animate-pulse" />
        <main className="max-w-6xl w-full mx-auto px-page-margin md:px-gutter-lg py-gutter-lg flex flex-col gap-gutter-md">
          <div className="h-12 max-w-2xl rounded-md bg-light-surface-container-high animate-pulse" />
          <div className="h-64 rounded-md bg-light-surface-container-lowest border border-light-outline-variant animate-pulse" />
        </main>
      </div>
    );
  }

  if (errorMsg || !checklist) {
    return (
      <div className="min-h-screen bg-light-surface flex items-center justify-center p-gutter-lg">
        <div className="max-w-md w-full rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-xl text-center flex flex-col items-center gap-gutter-md">
          <span className="material-symbols-outlined text-[40px] text-light-error" aria-hidden="true">
            error_outline
          </span>
          <h1 className="font-headline text-title-lg text-light-on-surface">
            Checklist indisponível
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            {errorMsg ?? 'Checklist não encontrado.'}
          </p>
          <Link
            to="/"
            className="inline-flex items-center gap-gutter-xs rounded px-gutter-md py-gutter-sm bg-light-primary text-light-on-primary font-label text-label-lg"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              arrow_back
            </span>
            Voltar ao Dashboard
          </Link>
        </div>
      </div>
    );
  }

  const fotosObrigatoriasPendentesCount =
    checklist.progresso.total_fotos_obrigatorias -
    checklist.progresso.fotos_obrigatorias_enviadas;

  return (
    <div className="min-h-screen flex flex-col bg-light-surface">
      <ExecutionHeader
        checklist={checklist}
        finishing={finishing}
        onFinish={() => void handleFinish()}
      />

      <main className="flex-1 w-full max-w-6xl mx-auto px-page-margin md:px-gutter-lg lg:px-gutter-xl py-gutter-md lg:py-gutter-lg flex flex-col gap-gutter-md lg:gap-gutter-lg">
        {/* Read-only notice when CONCLUIDO / IMPORTADO / CANCELADO */}
        {!editable && (
          <div className="rounded-md bg-status-success-bg text-on-status-success-bg border border-status-success px-gutter-md py-gutter-sm flex flex-wrap items-center justify-between gap-gutter-sm">
            <div className="flex items-center gap-gutter-sm">
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                lock
              </span>
              <span className="font-body text-body-md">
                {checklist.situacao === 'IMPORTADO'
                  ? 'Checklist importado em OS/Orçamento — bloqueado para novas edições.'
                  : checklist.situacao === 'CONCLUIDO'
                    ? 'Checklist concluído — bloqueado para alterações.'
                    : 'Checklist cancelado — somente leitura.'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="rounded px-gutter-md py-gutter-xs bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant font-label text-label-md"
            >
              Voltar ao Dashboard
            </button>
          </div>
        )}

        {/* Dados Gerais (KM, Combustível, Observação Geral e Ações) */}
        <section className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md flex flex-col gap-gutter-md">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-gutter-md items-end">
            <div className="md:col-span-3 flex flex-col gap-gutter-xs">
              <label
                htmlFor="exec-km"
                className="font-label text-label-md text-light-on-surface-variant"
              >
                Hodômetro (km)
              </label>
              <input
                id="exec-km"
                type="text"
                inputMode="numeric"
                disabled={!editable}
                value={kmDraft}
                onChange={(e) => {
                  const digits = e.target.value.replace(/\D/g, '');
                  setKmDraft(digits ? Number(digits).toLocaleString('pt-BR') : '');
                }}
                onBlur={() => {
                  const digits = kmDraft.replace(/\D/g, '');
                  const parsed = digits ? Number(digits) : null;
                  if (parsed !== checklist.km_atual) {
                    void handleSaveHeaderField({ km_atual: parsed });
                  }
                }}
                placeholder="Ex.: 48.120"
                className="w-full rounded border border-light-outline-variant bg-light-surface px-gutter-sm py-gutter-xs font-mono text-mono-md text-light-on-surface disabled:opacity-60"
              />
            </div>

            <div className="md:col-span-5 flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface-variant">
                Nível de Combustível
              </span>
              <div className="grid grid-cols-5 gap-gutter-xs">
                {NIVEIS_COMBUSTIVEL.map((frac) => {
                  const active = checklist.nivel_combustivel === frac;
                  return (
                    <button
                      key={frac}
                      type="button"
                      disabled={!editable}
                      aria-pressed={active}
                      onClick={() =>
                        void handleSaveHeaderField({
                          nivel_combustivel: active ? null : frac,
                        })
                      }
                      className={`rounded py-gutter-xs px-1 font-label text-label-sm text-center transition-colors duration-state-change ease-state-change disabled:opacity-60 ${
                        active
                          ? 'border-2 border-light-primary bg-light-secondary-container text-light-on-secondary-container'
                          : 'border border-light-outline-variant bg-light-surface text-light-on-surface-variant hover:bg-light-surface-container-low'
                      }`}
                    >
                      {frac}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="md:col-span-4 flex flex-wrap items-center justify-end gap-gutter-xs">
              {editable && checklist.token_acesso_hash && (
                <button
                  type="button"
                  onClick={() => void handleRevokeLink()}
                  className="inline-flex items-center gap-gutter-xs rounded px-gutter-sm py-gutter-xs bg-status-warning-bg text-on-status-warning-bg border border-status-warning hover:opacity-90 font-label text-label-md"
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    link_off
                  </span>
                  Revogar Link
                </button>
              )}
              {editable && (
                <button
                  type="button"
                  onClick={() => void handleCancelChecklist()}
                  className="inline-flex items-center gap-gutter-xs rounded px-gutter-sm py-gutter-xs bg-light-surface-container-lowest text-light-error border border-light-outline-variant hover:bg-light-error-container font-label text-label-md"
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    cancel
                  </span>
                  Cancelar Vistoria
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <label
              htmlFor="exec-obs-geral"
              className="font-label text-label-md text-light-on-surface-variant"
            >
              Observação geral do checklist
            </label>
            <input
              id="exec-obs-geral"
              type="text"
              disabled={!editable}
              value={obsGeralDraft}
              onChange={(e) => setObsGeralDraft(e.target.value)}
              onBlur={() => {
                const trimmed = obsGeralDraft.trim();
                if ((checklist.observacao ?? '') !== trimmed) {
                  void handleSaveHeaderField({ observacao: trimmed || null });
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') e.currentTarget.blur();
              }}
              placeholder="Anotações gerais sobre o recebimento/entrega do veículo (independente dos itens)..."
              className="w-full rounded border border-light-outline-variant bg-light-surface px-gutter-sm py-gutter-xs font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary disabled:opacity-60"
            />
          </div>
        </section>

        {/* Segmented Control Navigation Tabs */}
        <nav
          aria-label="Etapas da inspeção"
          className="bg-light-surface-container-high p-gutter-xs rounded-md grid grid-cols-3 gap-gutter-xs lg:max-w-2xl"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'items'}
            onClick={() => setActiveTab('items')}
            className={`rounded px-gutter-sm lg:px-gutter-md py-gutter-sm text-center transition-colors duration-state-change ease-state-change border ${
              activeTab === 'items'
                ? 'bg-light-surface-container-lowest text-light-primary border-light-outline-variant'
                : 'bg-transparent text-light-on-surface-variant border-transparent hover:text-light-on-surface'
            }`}
          >
            <span className="font-label text-label-md lg:text-label-lg block">
              Itens de Inspeção
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'required-photos'}
            onClick={() => setActiveTab('required-photos')}
            className={`rounded px-gutter-sm lg:px-gutter-md py-gutter-sm text-center transition-colors duration-state-change ease-state-change border ${
              activeTab === 'required-photos'
                ? 'bg-light-surface-container-lowest text-light-primary border-light-outline-variant'
                : 'bg-transparent text-light-on-surface-variant border-transparent hover:text-light-on-surface'
            }`}
          >
            <span className="font-label text-label-md lg:text-label-lg inline-flex items-center justify-center gap-gutter-xs">
              Fotos Obrigatórias
              {fotosObrigatoriasPendentesCount > 0 && editable && (
                <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-status-warning-bg text-on-status-warning-bg font-label text-[11px] tabular-nums">
                  {fotosObrigatoriasPendentesCount}
                </span>
              )}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'free-photos'}
            onClick={() => setActiveTab('free-photos')}
            className={`rounded px-gutter-sm lg:px-gutter-md py-gutter-sm text-center transition-colors duration-state-change ease-state-change border ${
              activeTab === 'free-photos'
                ? 'bg-light-surface-container-lowest text-light-primary border-light-outline-variant'
                : 'bg-transparent text-light-on-surface-variant border-transparent hover:text-light-on-surface'
            }`}
          >
            <span className="font-label text-label-md lg:text-label-lg block">
              Fotos Livres &amp; Avarias
            </span>
          </button>
        </nav>

        {/* Active Tab Panel */}
        {activeTab === 'items' && (
          <InspectionItemsTab
            categorias={checklist.categorias}
            editable={editable}
            savingItemId={savingItemId}
            highlightedAnswerIds={highlightedAnswerIds}
            onResponderItem={handleResponderItem}
            onGoToRequiredPhotos={() => setActiveTab('required-photos')}
            onAddCategory={handleAddCategory}
            onRenameCategory={handleRenameCategory}
            onDeleteCategory={handleDeleteCategory}
            onAddItem={handleAddItem}
            onDeleteItem={handleDeleteItem}
          />
        )}

        {activeTab === 'required-photos' && (
          <RequiredPhotosTab
            categorias={checklist.categorias}
            editable={editable}
            uploadingItemId={uploadingItemId}
            highlightedPendingIds={highlightedPendingIds}
            onUploadPhoto={handleUploadRequiredPhoto}
          />
        )}

        {activeTab === 'free-photos' && (
          <FreePhotosTab
            fotosLivres={checklist.fotos_livres}
            editable={editable}
            uploadingFree={uploadingFree}
            deletingPhotoId={deletingPhotoId}
            onAddFreePhoto={handleAddFreePhoto}
            onUpdateDescription={handleUpdateFreePhotoDescription}
            onDeletePhoto={handleDeleteFreePhoto}
          />
        )}
      </main>

      <PendingCompletionModal
        pendentesFoto={pendentesFoto}
        pendentesResposta={pendentesResposta}
        onClose={clearPendingModal}
        onGoToRequiredPhotos={() => {
          clearPendingModal();
          setActiveTab('required-photos');
        }}
        onGoToInspectionItems={() => {
          clearPendingModal();
          setActiveTab('items');
        }}
      />

      <ToastBanner toast={toast} onDismiss={dismissToast} />
    </div>
  );
}
