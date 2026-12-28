import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  isItemFotoObrigatoria,
  type CriarModeloChecklistInput,
  type ModeloChecklistCompleto,
  type TipoVeiculo,
} from '@checklist/shared';
import { ACTIVE_COD_CICOM, apiClient } from '../services/api';
import { DashboardHeader } from '../components/dashboard/DashboardHeader';
import { ModeloEditorModal } from '../components/admin/ModeloEditorModal';
import { ToastBanner, type ToastState } from '../components/ui/ToastBanner';

type ModeloFilterKey = 'todos' | 'COMPLETO' | 'APENAS_FOTOS';

const VEICULO_LABEL: Record<TipoVeiculo, string> = {
  CARRO: 'Carro',
  MOTO: 'Moto',
  CAMINHAO: 'Caminhão',
  UTILITARIO: 'Utilitário',
  OUTRO: 'Outro',
};

export function AdminModelosPage() {
  const [modelos, setModelos] = useState<ModeloChecklistCompleto[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [filterMode, setFilterMode] = useState<ModeloFilterKey>('todos');
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<number | null>(null);

  const [editorState, setEditorState] = useState<{
    open: boolean;
    mode: 'create' | 'edit' | 'duplicate';
    model: ModeloChecklistCompleto | null;
  }>({ open: false, mode: 'create', model: null });

  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const showToast = useCallback((message: string, variant: 'success' | 'error' = 'success') => {
    setToast({ message, variant });
  }, []);

  const loadModelos = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const list = await apiClient.modelos.listar();
      setModelos(list);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Não foi possível carregar os modelos.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadModelos();
  }, [loadModelos]);

  const filteredModelos = useMemo(() => {
    const q = search.trim().toLowerCase();
    return modelos.filter((m) => {
      if (filterMode !== 'todos' && m.tipo_checklist !== filterMode) return false;
      if (!q) return true;
      return (
        m.nome.toLowerCase().includes(q) ||
        (m.descricao ?? '').toLowerCase().includes(q) ||
        VEICULO_LABEL[m.tipo_veiculo].toLowerCase().includes(q)
      );
    });
  }, [modelos, filterMode, search]);

  const handleSaveModelo = async (payload: CriarModeloChecklistInput) => {
    setSaving(true);
    try {
      if (editorState.mode === 'edit' && editorState.model) {
        await apiClient.modelos.atualizar(editorState.model.cod_modelo_checklist, payload);
        showToast('Modelo atualizado com sucesso!');
      } else {
        await apiClient.modelos.criar(payload);
        showToast(
          editorState.mode === 'duplicate'
            ? 'Modelo duplicado com sucesso!'
            : 'Novo modelo criado com sucesso!',
        );
      }
      setEditorState({ open: false, mode: 'create', model: null });
      await loadModelos();
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteModelo = async (modelo: ModeloChecklistCompleto) => {
    const confirmed = window.confirm(
      `Deseja excluir o modelo "${modelo.nome}"? Modelos já usados em checklists são protegidos pelo sistema.`,
    );
    if (!confirmed) return;

    setDeletingId(modelo.cod_modelo_checklist);
    try {
      await apiClient.modelos.excluir(modelo.cod_modelo_checklist);
      showToast('Modelo excluído.');
      await loadModelos();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Não foi possível excluir o modelo.',
        'error',
      );
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-light-surface">
      <DashboardHeader
        codCicom={ACTIVE_COD_CICOM}
        ctaLabel="Novo Modelo"
        ctaIcon="add"
        onNovoChecklist={() =>
          setEditorState({ open: true, mode: 'create', model: null })
        }
      />

      <main className="flex-1 w-full max-w-7xl mx-auto px-page-margin md:px-gutter-lg lg:px-gutter-xl py-gutter-lg flex flex-col gap-gutter-lg">
        {/* Title + Context */}
        <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-gutter-sm">
          <div className="flex flex-col gap-gutter-xs">
            <h1 className="font-headline text-headline-md md:text-headline-lg text-light-on-surface">
              Modelos de Checklist
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Configure categorias, perguntas e fotos obrigatórias. Alterações aplicam-se
              apenas a novos checklists — vistorias já iniciadas preservam sua réplica.
            </p>
          </div>
          <span className="font-label text-label-md text-light-on-surface-variant tabular-nums shrink-0">
            {filteredModelos.length === 1
              ? '1 modelo exibido'
              : `${filteredModelos.length} modelos exibidos`}
          </span>
        </section>

        {/* Search + Filter Chips */}
        <section className="flex flex-col gap-gutter-md">
          <div className="relative flex items-center w-full lg:max-w-xl rounded bg-light-surface-container-lowest border border-light-outline-variant focus-within:border-light-primary focus-within:ring-1 focus-within:ring-light-primary">
            <span
              className="material-symbols-outlined text-[20px] text-light-on-surface-variant pl-gutter-md pointer-events-none"
              aria-hidden="true"
            >
              search
            </span>
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por nome do modelo, descrição ou tipo de veículo..."
              className="w-full border-0 bg-transparent py-gutter-sm pl-gutter-sm pr-gutter-md font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:ring-0"
            />
          </div>

          <div className="flex items-center gap-gutter-sm overflow-x-auto no-scrollbar pb-gutter-xs">
            {(
              [
                { key: 'todos', label: 'Todos' },
                { key: 'COMPLETO', label: 'Vistoria Completa (Oficina)' },
                { key: 'APENAS_FOTOS', label: 'Link Cliente (Apenas Fotos)' },
              ] as const
            ).map((pill) => {
              const selected = filterMode === pill.key;
              return (
                <button
                  key={pill.key}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setFilterMode(pill.key)}
                  className={`inline-flex items-center rounded-full px-gutter-md py-gutter-xs border whitespace-nowrap shrink-0 transition-colors duration-state-change ease-state-change ${
                    selected
                      ? 'bg-light-primary text-light-on-primary border-light-primary'
                      : 'bg-light-surface-container-lowest text-light-on-surface-variant border-light-outline-variant hover:bg-light-surface-container-low'
                  }`}
                >
                  <span className="font-label text-label-lg">{pill.label}</span>
                </button>
              );
            })}
          </div>
        </section>

        {errorMsg && (
          <div
            role="alert"
            className="rounded-md bg-light-error-container text-light-on-error-container border border-light-error p-gutter-md flex items-center justify-between gap-gutter-md"
          >
            <span className="font-body text-body-md">{errorMsg}</span>
            <button
              type="button"
              onClick={() => void loadModelos()}
              className="rounded px-gutter-md py-gutter-xs bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant font-label text-label-md"
            >
              Tentar novamente
            </button>
          </div>
        )}

        {/* Models List */}
        {loading ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-md">
            {[0, 1].map((idx) => (
              <div
                key={idx}
                className="h-52 rounded-md bg-light-surface-container-lowest border border-light-outline-variant animate-pulse"
              />
            ))}
          </div>
        ) : filteredModelos.length === 0 ? (
          <div className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-xl text-center flex flex-col items-center gap-gutter-sm">
            <span
              className="material-symbols-outlined text-[36px] text-light-secondary"
              aria-hidden="true"
            >
              tune
            </span>
            <h2 className="font-headline text-title-lg text-light-on-surface">
              Nenhum modelo encontrado
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Crie um novo modelo de checklist ou ajuste os filtros de busca.
            </p>
          </div>
        ) : (
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-md items-start">
            {filteredModelos.map((modelo) => {
              const totalItens = modelo.categorias.reduce((a, c) => a + c.itens.length, 0);
              const totalFotosObr = modelo.categorias.reduce(
                (a, c) => a + c.itens.filter((i) => isItemFotoObrigatoria(i)).length,
                0,
              );
              const isExpanded = expandedId === modelo.cod_modelo_checklist;
              const isApenasFotos = modelo.tipo_checklist === 'APENAS_FOTOS';

              return (
                <article
                  key={modelo.cod_modelo_checklist}
                  className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md lg:p-gutter-lg flex flex-col gap-gutter-md"
                >
                  <header className="flex items-start justify-between gap-gutter-sm">
                    <div className="flex flex-col gap-gutter-xs">
                      <div className="flex flex-wrap items-center gap-gutter-xs">
                        <span className="font-mono text-mono-sm text-light-on-surface-variant">
                          #{modelo.cod_modelo_checklist}
                        </span>
                        <h2 className="font-headline text-title-md text-light-on-surface">
                          {modelo.nome}
                        </h2>
                      </div>
                      {modelo.descricao && (
                        <p className="font-body text-body-md text-light-on-surface-variant">
                          {modelo.descricao}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-col items-end gap-gutter-xs shrink-0">
                      <span className="rounded px-gutter-sm py-gutter-xs bg-badge-neutral-bg text-on-badge-neutral-bg font-label text-label-md">
                        {VEICULO_LABEL[modelo.tipo_veiculo]}
                      </span>
                      <span
                        className={`rounded px-gutter-sm py-gutter-xs font-label text-label-sm ${
                          isApenasFotos
                            ? 'bg-status-info-bg text-on-status-info-bg'
                            : 'bg-status-progress-bg text-on-status-progress-bg'
                        }`}
                      >
                        {isApenasFotos ? 'Link Cliente' : 'Oficina'}
                      </span>
                    </div>
                  </header>

                  {/* Metrics */}
                  <div className="flex flex-wrap items-center gap-gutter-md rounded bg-light-surface-container-low border border-light-surface-container px-gutter-md py-gutter-sm">
                    <span className="font-body text-body-sm text-light-on-surface tabular-nums">
                      <strong>{modelo.categorias.length}</strong> categorias
                    </span>
                    <span className="font-body text-body-sm text-light-on-surface tabular-nums">
                      <strong>{totalItens}</strong> itens
                    </span>
                    <span className="font-body text-body-sm text-light-on-surface tabular-nums inline-flex items-center gap-gutter-xs">
                      <span
                        className="material-symbols-outlined text-[15px] text-light-primary"
                        aria-hidden="true"
                      >
                        photo_camera
                      </span>
                      <strong>{totalFotosObr}</strong> fotos obrigatórias
                    </span>
                  </div>

                  {/* Expandable Structure Preview */}
                  <div>
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedId(isExpanded ? null : modelo.cod_modelo_checklist)
                      }
                      className="inline-flex items-center gap-gutter-xs text-light-primary font-label text-label-md hover:underline"
                    >
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                        {isExpanded ? 'expand_less' : 'expand_more'}
                      </span>
                      {isExpanded ? 'Ocultar estrutura' : 'Visualizar categorias e itens'}
                    </button>

                    {isExpanded && (
                      <div className="mt-gutter-sm flex flex-col gap-gutter-sm">
                        {modelo.categorias.map((cat) => (
                          <div
                            key={cat.cod_modelo_categoria}
                            className="rounded border border-light-outline-variant bg-light-surface p-gutter-sm flex flex-col gap-gutter-xs"
                          >
                            <span className="font-headline text-label-lg text-light-on-surface">
                              {cat.titulo} ({cat.itens.length})
                            </span>
                            <ul className="flex flex-col gap-[2px]">
                              {cat.itens.map((item) => (
                                <li
                                  key={item.cod_modelo_item}
                                  className="flex items-center justify-between gap-gutter-sm font-body text-body-sm text-light-on-surface-variant"
                                >
                                  <span>• {item.descricao}</span>
                                  {isItemFotoObrigatoria(item) && (
                                    <span className="rounded px-gutter-xs bg-status-info-bg text-on-status-info-bg font-label text-[11px] shrink-0">
                                      Foto obrig.
                                    </span>
                                  )}
                                </li>
                              ))}
                            </ul>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Card Footer Actions */}
                  <footer className="flex items-center gap-gutter-sm pt-gutter-sm border-t border-light-surface-container">
                    <button
                      type="button"
                      onClick={() =>
                        setEditorState({ open: true, mode: 'edit', model: modelo })
                      }
                      className="flex-1 inline-flex items-center justify-center gap-gutter-xs rounded px-gutter-md py-gutter-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg transition-colors duration-state-change ease-state-change"
                    >
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                        edit
                      </span>
                      Editar
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setEditorState({ open: true, mode: 'duplicate', model: modelo })
                      }
                      aria-label="Duplicar modelo"
                      className="inline-flex items-center justify-center gap-gutter-xs rounded px-gutter-md py-gutter-sm bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low font-label text-label-md transition-colors duration-state-change ease-state-change"
                    >
                      <span
                        className="material-symbols-outlined text-[18px] text-light-secondary"
                        aria-hidden="true"
                      >
                        content_copy
                      </span>
                      Duplicar
                    </button>

                    <button
                      type="button"
                      disabled={deletingId === modelo.cod_modelo_checklist}
                      onClick={() => void handleDeleteModelo(modelo)}
                      aria-label="Excluir modelo"
                      className="inline-flex items-center justify-center w-10 h-10 rounded text-light-error border border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-error-container disabled:opacity-50 transition-colors duration-state-change ease-state-change shrink-0"
                    >
                      <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                        delete
                      </span>
                    </button>
                  </footer>
                </article>
              );
            })}
          </section>
        )}
      </main>

      <ModeloEditorModal
        open={editorState.open}
        mode={editorState.mode}
        initialModel={editorState.model}
        saving={saving}
        onClose={() => setEditorState({ open: false, mode: 'create', model: null })}
        onSave={handleSaveModelo}
      />

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}

