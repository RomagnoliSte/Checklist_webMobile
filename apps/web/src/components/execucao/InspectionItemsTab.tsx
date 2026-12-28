import { useState, type FormEvent } from 'react';
import {
  isItemFotoObrigatoria,
  type CategoriaComItens,
  type CriarItemExecucaoInput,
  type FlagSimNao,
  type ItemComFotos,
  type RespostaInspecaoPadrao,
  type TipoRespostaExecucao,
} from '@checklist/shared';

interface InspectionItemsTabProps {
  categorias: CategoriaComItens[];
  editable: boolean;
  savingItemId: number | null;
  highlightedAnswerIds?: Set<number>;
  onResponderItem: (
    item: ItemComFotos,
    payload: { resposta?: string | null; observacao?: string | null },
  ) => Promise<void>;
  onGoToRequiredPhotos?: () => void;
  onAddCategory?: (titulo: string) => Promise<void>;
  onRenameCategory?: (codCategoria: number, titulo: string) => Promise<void>;
  onDeleteCategory?: (codCategoria: number, titulo: string) => Promise<void>;
  onAddItem?: (codCategoria: number, payload: CriarItemExecucaoInput) => Promise<void>;
  onDeleteItem?: (item: ItemComFotos) => Promise<void>;
}

const CHOICE_OPTIONS: Array<{
  value: RespostaInspecaoPadrao;
  label: string;
  selectedClass: string;
  hoverClass: string;
}> = [
  {
    value: 'OK',
    label: 'OK',
    selectedClass: 'bg-status-success text-on-status-success border-status-success',
    hoverClass: 'hover:bg-status-success-bg hover:text-on-status-success-bg',
  },
  {
    value: 'ATENCAO',
    label: 'Atenção',
    selectedClass: 'bg-status-warning text-on-status-warning border-status-warning',
    hoverClass: 'hover:bg-status-warning-bg hover:text-on-status-warning-bg',
  },
  {
    value: 'CRITICO',
    label: 'Crítico',
    selectedClass: 'bg-light-error text-light-on-error border-light-error',
    hoverClass: 'hover:bg-light-error-container hover:text-light-on-error-container',
  },
  {
    value: 'NA',
    label: 'N/A',
    selectedClass: 'bg-light-secondary text-light-on-secondary border-light-secondary',
    hoverClass: 'hover:bg-light-surface-container',
  },
];

const SIM_NAO_OPTIONS: Array<{
  value: 'SIM' | 'NAO';
  label: string;
  selectedClass: string;
  hoverClass: string;
}> = [
  {
    value: 'SIM',
    label: 'Sim',
    selectedClass: 'bg-status-success text-on-status-success border-status-success',
    hoverClass: 'hover:bg-status-success-bg hover:text-on-status-success-bg',
  },
  {
    value: 'NAO',
    label: 'Não',
    selectedClass: 'bg-light-error text-light-on-error border-light-error',
    hoverClass: 'hover:bg-light-error-container hover:text-light-on-error-container',
  },
];

function getCategoryIcon(titulo: string): string {
  const lower = titulo.toLowerCase();
  if (lower.includes('ilumina')) return 'lightbulb';
  if (lower.includes('interior') || lower.includes('painel')) return 'speed';
  if (lower.includes('pneu') || lower.includes('roda')) return 'tire_repair';
  if (lower.includes('motor') || lower.includes('níve') || lower.includes('nive')) return 'oil_barrel';
  if (lower.includes('foto')) return 'photo_camera';
  if (lower.includes('lataria') || lower.includes('funilaria')) return 'directions_car';
  return 'fact_check';
}

export function InspectionItemsTab({
  categorias,
  editable,
  savingItemId,
  highlightedAnswerIds,
  onResponderItem,
  onGoToRequiredPhotos,
  onAddCategory,
  onRenameCategory,
  onDeleteCategory,
  onAddItem,
  onDeleteItem,
}: InspectionItemsTabProps) {
  const [expandedMap, setExpandedMap] = useState<Record<number, boolean>>(() => {
    const initial: Record<number, boolean> = {};
    categorias.forEach((cat, idx) => {
      initial[cat.cod_categoria_checklist] = idx < 2;
    });
    return initial;
  });

  const [openNotes, setOpenNotes] = useState<Record<number, boolean>>({});
  const [noteDrafts, setNoteDrafts] = useState<Record<number, string>>({});

  // Nova categoria manual
  const [showAddCategory, setShowAddCategory] = useState(false);
  const [newCategoryTitle, setNewCategoryTitle] = useState('');
  const [addingCategory, setAddingCategory] = useState(false);

  // Edição rápida de título da categoria
  const [editingCatId, setEditingCatId] = useState<number | null>(null);
  const [editingCatTitle, setEditingCatTitle] = useState('');

  // Novo item manual dentro de uma categoria
  const [addingItemCatId, setAddingItemCatId] = useState<number | null>(null);
  const [newItemDesc, setNewItemDesc] = useState('');
  const [newItemType, setNewItemType] = useState<TipoRespostaExecucao>('CONFORME_NAO_CONFORME');
  const [newItemFotoObrig, setNewItemFotoObrig] = useState<FlagSimNao>('N');
  const [savingNewItem, setSavingNewItem] = useState(false);

  const handleSubmitNewCategory = async (e: FormEvent) => {
    e.preventDefault();
    if (!onAddCategory || newCategoryTitle.trim().length < 2) return;
    setAddingCategory(true);
    try {
      await onAddCategory(newCategoryTitle.trim());
      setNewCategoryTitle('');
      setShowAddCategory(false);
    } finally {
      setAddingCategory(false);
    }
  };

  const handleSubmitRenameCategory = async (codCategoria: number) => {
    if (!onRenameCategory || editingCatTitle.trim().length < 2) {
      setEditingCatId(null);
      return;
    }
    await onRenameCategory(codCategoria, editingCatTitle.trim());
    setEditingCatId(null);
  };

  const handleSubmitNewItem = async (e: FormEvent, codCategoria: number) => {
    e.preventDefault();
    if (!onAddItem || newItemDesc.trim().length < 2) return;
    setSavingNewItem(true);
    try {
      await onAddItem(codCategoria, {
        descricao: newItemDesc.trim(),
        tipo_resposta: newItemType,
        foto_obrigatoria: newItemType === 'FOTO' ? 'S' : newItemFotoObrig,
      });
      setNewItemDesc('');
      setNewItemType('CONFORME_NAO_CONFORME');
      setNewItemFotoObrig('N');
      setAddingItemCatId(null);
    } finally {
      setSavingNewItem(false);
    }
  };

  return (
    <section role="tabpanel" aria-label="Itens de Inspeção" className="flex flex-col gap-gutter-md">
      {/* Barra de inclusão de nova categoria durante a execução */}
      {editable && onAddCategory && (
        <div className="flex flex-col gap-gutter-sm">
          {!showAddCategory ? (
            <button
              type="button"
              onClick={() => setShowAddCategory(true)}
              className="self-start inline-flex items-center gap-gutter-xs rounded px-gutter-md py-gutter-sm bg-light-surface-container-lowest text-light-primary border border-light-outline-variant hover:bg-light-surface-container-low font-label text-label-lg transition-colors duration-state-change ease-state-change"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                create_new_folder
              </span>
              + Adicionar Categoria na Vistoria
            </button>
          ) : (
            <form
              onSubmit={(e) => void handleSubmitNewCategory(e)}
              className="rounded-md bg-light-surface-container-lowest border border-light-primary p-gutter-md flex flex-col sm:flex-row items-stretch sm:items-center gap-gutter-sm"
            >
              <input
                type="text"
                autoFocus
                value={newCategoryTitle}
                onChange={(e) => setNewCategoryTitle(e.target.value)}
                placeholder="Título da nova categoria (ex.: Acessórios / Pertences)..."
                className="flex-1 rounded border border-light-outline-variant bg-light-surface px-gutter-sm py-gutter-sm font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              />
              <div className="flex items-center gap-gutter-xs">
                <button
                  type="submit"
                  disabled={addingCategory || newCategoryTitle.trim().length < 2}
                  className="rounded px-gutter-md py-gutter-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container disabled:opacity-50 font-label text-label-md"
                >
                  {addingCategory ? 'Adicionando...' : 'Criar Categoria'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowAddCategory(false);
                    setNewCategoryTitle('');
                  }}
                  className="rounded px-gutter-sm py-gutter-sm bg-light-surface-container-low text-light-on-surface border border-light-outline-variant font-label text-label-md"
                >
                  Cancelar
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {categorias.length === 0 ? (
        <div className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-xl text-center flex flex-col items-center gap-gutter-sm">
          <span className="material-symbols-outlined text-[36px] text-light-secondary" aria-hidden="true">
            fact_check
          </span>
          <h2 className="font-headline text-title-md text-light-on-surface">
            Nenhuma categoria configurada
          </h2>
          <p className="font-body text-body-md text-light-on-surface-variant max-w-md">
            Use o botão acima para adicionar uma categoria manualmente nesta execução.
          </p>
        </div>
      ) : (
        categorias.map((cat, idx) => {
          const isExpanded = expandedMap[cat.cod_categoria_checklist] ?? idx < 2;
          const itensAvaliaveis = cat.itens.filter((i) => i.tipo_resposta !== null);
          const total = itensAvaliaveis.length;
          const answered = itensAvaliaveis.filter((i) =>
            i.tipo_resposta === 'FOTO'
              ? i.fotos.length > 0
              : Boolean(i.resposta && i.resposta.trim().length > 0),
          ).length;
          const allDone = answered === total && total > 0;
          const isManualCat = cat.cod_modelo_categoria === null;
          const isEditingThisCat = editingCatId === cat.cod_categoria_checklist;

          return (
            <article
              key={cat.cod_categoria_checklist}
              className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant overflow-hidden"
            >
              {/* Accordion Header */}
              <div
                className={`px-gutter-md lg:px-gutter-lg py-gutter-md flex items-center justify-between gap-gutter-sm bg-light-surface-container-low ${
                  isExpanded ? 'border-b border-light-outline-variant' : ''
                }`}
              >
                {isEditingThisCat ? (
                  <div className="flex-1 flex items-center gap-gutter-sm">
                    <input
                      type="text"
                      autoFocus
                      value={editingCatTitle}
                      onChange={(e) => setEditingCatTitle(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          void handleSubmitRenameCategory(cat.cod_categoria_checklist);
                        } else if (e.key === 'Escape') {
                          setEditingCatId(null);
                        }
                      }}
                      className="flex-1 rounded border border-light-primary bg-light-surface-container-lowest px-gutter-sm py-gutter-xs font-headline text-title-md text-light-on-surface"
                    />
                    <button
                      type="button"
                      onClick={() => void handleSubmitRenameCategory(cat.cod_categoria_checklist)}
                      className="rounded px-gutter-sm py-gutter-xs bg-light-primary text-light-on-primary font-label text-label-sm"
                    >
                      Salvar
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingCatId(null)}
                      className="rounded px-gutter-sm py-gutter-xs bg-light-surface-container text-light-on-surface font-label text-label-sm"
                    >
                      Cancelar
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    onClick={() =>
                      setExpandedMap((prev) => ({
                        ...prev,
                        [cat.cod_categoria_checklist]: !isExpanded,
                      }))
                    }
                    className="flex-1 flex items-center gap-gutter-sm text-left min-w-0"
                  >
                    <span
                      className="material-symbols-outlined text-[20px] text-light-primary shrink-0"
                      aria-hidden="true"
                    >
                      {getCategoryIcon(cat.titulo)}
                    </span>
                    <h2 className="font-headline text-title-md text-light-on-surface truncate">
                      {cat.titulo}
                    </h2>
                    {isManualCat && (
                      <span className="rounded px-gutter-xs py-[2px] bg-badge-neutral-bg text-on-badge-neutral-bg font-label text-[11px] shrink-0">
                        Manual
                      </span>
                    )}
                  </button>
                )}

                <div className="flex items-center gap-gutter-xs shrink-0">
                  {total > 0 && (
                    <span
                      className={`font-label text-label-md rounded px-gutter-sm py-gutter-xs tabular-nums ${
                        allDone
                          ? 'text-on-status-success-bg bg-status-success-bg'
                          : 'text-on-status-progress-bg bg-status-progress-bg'
                      }`}
                    >
                      {answered}/{total}
                    </span>
                  )}

                  {editable && onRenameCategory && !isEditingThisCat && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingCatId(cat.cod_categoria_checklist);
                        setEditingCatTitle(cat.titulo);
                      }}
                      aria-label="Renomear categoria"
                      className="w-8 h-8 rounded inline-flex items-center justify-center text-light-on-surface-variant hover:bg-light-surface-container"
                    >
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                        edit
                      </span>
                    </button>
                  )}

                  {editable && onDeleteCategory && !isEditingThisCat && (
                    <button
                      type="button"
                      onClick={() =>
                        void onDeleteCategory(cat.cod_categoria_checklist, cat.titulo)
                      }
                      aria-label="Excluir categoria"
                      className="w-8 h-8 rounded inline-flex items-center justify-center text-light-error hover:bg-light-error-container"
                    >
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                        delete
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    aria-label={isExpanded ? 'Recolher categoria' : 'Expandir categoria'}
                    onClick={() =>
                      setExpandedMap((prev) => ({
                        ...prev,
                        [cat.cod_categoria_checklist]: !isExpanded,
                      }))
                    }
                    className="w-8 h-8 rounded inline-flex items-center justify-center text-light-on-surface-variant hover:bg-light-surface-container"
                  >
                    <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                      {isExpanded ? 'expand_less' : 'expand_more'}
                    </span>
                  </button>
                </div>
              </div>

              {isExpanded && (
                <div className="divide-y divide-light-surface-container">
                  {cat.itens.map((item) => {
                    const isManualItem = item.cod_modelo_item === null;
                    const isHighlightedAnswer = highlightedAnswerIds?.has(item.cod_item_categoria);

                    // Item do tipo FOTO: aparece de forma informativa orientando usar a aba de Fotos Obrigatórias
                    if (item.tipo_resposta === 'FOTO') {
                      const hasPhoto = item.fotos.length > 0;
                      return (
                        <div
                          key={item.cod_item_categoria}
                          className="px-gutter-md lg:px-gutter-lg py-gutter-md flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm"
                        >
                          <div className="flex items-center gap-gutter-sm">
                            <span
                              className={`material-symbols-outlined text-[20px] shrink-0 ${
                                hasPhoto ? 'text-status-success' : 'text-status-info'
                              }`}
                              aria-hidden="true"
                            >
                              {hasPhoto ? 'check_circle' : 'photo_camera'}
                            </span>
                            <div className="flex flex-col">
                              <div className="flex flex-wrap items-center gap-gutter-xs">
                                <span className="font-body text-body-md text-light-on-surface">
                                  {item.descricao}
                                </span>
                                {isManualItem && (
                                  <span className="rounded px-gutter-xs py-[1px] bg-badge-neutral-bg text-on-badge-neutral-bg font-label text-[11px]">
                                    Manual
                                  </span>
                                )}
                              </div>
                              <span className="font-body text-body-sm text-light-on-surface-variant">
                                {hasPhoto
                                  ? 'Foto obrigatória registrada — você pode conferir ou refazer na aba Fotos Obrigatórias.'
                                  : 'Foto obrigatória — use a aba Fotos Obrigatórias para capturar.'}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-gutter-xs shrink-0">
                            {onGoToRequiredPhotos && (
                              <button
                                type="button"
                                onClick={onGoToRequiredPhotos}
                                className={`inline-flex items-center justify-center gap-gutter-xs rounded px-gutter-sm py-gutter-xs font-label text-label-md transition-colors duration-state-change ease-state-change ${
                                  hasPhoto
                                    ? 'bg-status-success-bg text-on-status-success-bg border border-status-success hover:opacity-90'
                                    : 'bg-status-info-bg text-on-status-info-bg border border-light-outline-variant hover:bg-light-secondary-container'
                                }`}
                              >
                                <span
                                  className="material-symbols-outlined text-[16px]"
                                  aria-hidden="true"
                                >
                                  photo_camera
                                </span>
                                <span>{hasPhoto ? 'Ver na aba Fotos' : 'Ir para aba Fotos'}</span>
                              </button>
                            )}
                            {editable && onDeleteItem && (
                              <button
                                type="button"
                                onClick={() => void onDeleteItem(item)}
                                aria-label="Excluir item"
                                className="w-8 h-8 rounded inline-flex items-center justify-center text-light-error hover:bg-light-error-container"
                              >
                                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                                  delete
                                </span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    }

                    const hasNote = Boolean(item.observacao && item.observacao.trim().length > 0);
                    const noteVisible = openNotes[item.cod_item_categoria] ?? hasNote;
                    const noteValue =
                      noteDrafts[item.cod_item_categoria] ?? item.observacao ?? '';
                    const isSaving = savingItemId === item.cod_item_categoria;
                    const requiresPhoto = isItemFotoObrigatoria(item);

                    const handleSaveNote = async () => {
                      const trimmed = noteValue.trim();
                      if ((item.observacao ?? '') === trimmed) return;
                      await onResponderItem(item, {
                        resposta: item.resposta,
                        observacao: trimmed || null,
                      });
                    };

                    return (
                      <div
                        key={item.cod_item_categoria}
                        className={`px-gutter-md lg:px-gutter-lg py-gutter-md flex flex-col gap-gutter-sm ${
                          isHighlightedAnswer ? 'bg-light-error-container/30' : ''
                        }`}
                      >
                        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-gutter-sm lg:gap-gutter-lg">
                          {/* Item Title + Badges + Mobile Action Buttons */}
                          <div className="flex items-center justify-between gap-gutter-sm flex-1">
                            <div className="flex flex-wrap items-center gap-gutter-xs">
                              <span className="font-body text-body-md text-light-on-surface">
                                {item.descricao}
                              </span>
                              {isManualItem && (
                                <span className="rounded px-gutter-xs py-[2px] bg-badge-neutral-bg text-on-badge-neutral-bg font-label text-[11px]">
                                  Manual
                                </span>
                              )}
                              {item.tipo_resposta === null && (
                                <span className="rounded px-gutter-xs py-[2px] bg-light-surface-container text-light-on-surface-variant font-label text-[11px]">
                                  Informativo (opcional)
                                </span>
                              )}
                              {isHighlightedAnswer && (
                                <span className="rounded px-gutter-xs py-[2px] bg-light-error-container text-light-on-error-container font-label text-[11px]">
                                  Resposta obrigatória
                                </span>
                              )}
                              {requiresPhoto && (
                                <button
                                  type="button"
                                  onClick={onGoToRequiredPhotos}
                                  className="inline-flex items-center gap-gutter-xs rounded px-gutter-xs py-[2px] bg-status-info-bg text-on-status-info-bg font-label text-label-sm hover:underline"
                                >
                                  <span
                                    className="material-symbols-outlined text-[13px]"
                                    aria-hidden="true"
                                  >
                                    photo_camera
                                  </span>
                                  Foto obrigatória — use a aba Fotos
                                </button>
                              )}
                            </div>

                            <div className="flex items-center gap-gutter-xs lg:hidden shrink-0">
                              <button
                                type="button"
                                onClick={() =>
                                  setOpenNotes((prev) => ({
                                    ...prev,
                                    [item.cod_item_categoria]: !noteVisible,
                                  }))
                                }
                                aria-label={hasNote ? 'Editar observação' : 'Adicionar observação'}
                                className={`inline-flex items-center justify-center w-9 h-9 rounded transition-colors duration-state-change ease-state-change ${
                                  hasNote || noteVisible
                                    ? 'text-light-primary bg-light-secondary-container'
                                    : 'text-light-on-surface-variant hover:bg-light-surface-container-low'
                                }`}
                              >
                                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                                  edit_note
                                </span>
                              </button>
                              {editable && onDeleteItem && (
                                <button
                                  type="button"
                                  onClick={() => void onDeleteItem(item)}
                                  aria-label="Excluir item"
                                  className="w-9 h-9 rounded inline-flex items-center justify-center text-light-error hover:bg-light-error-container"
                                >
                                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                                    delete
                                  </span>
                                </button>
                              )}
                            </div>
                          </div>

                          {/* Status Controls + Desktop Note/Delete Buttons */}
                          <div className="flex items-center gap-gutter-sm lg:shrink-0">
                            {item.tipo_resposta === null ? (
                              <span className="font-body text-body-sm text-light-on-surface-variant">
                                Sem resposta obrigatória (use observação se desejar)
                              </span>
                            ) : item.tipo_resposta === 'TEXTO' ? (
                              <input
                                type="text"
                                maxLength={1000}
                                disabled={!editable || isSaving}
                                defaultValue={item.resposta ?? ''}
                                onBlur={(e) => {
                                  const val = e.target.value.trim();
                                  if (val !== (item.resposta ?? '')) {
                                    void onResponderItem(item, {
                                      resposta: val || null,
                                      observacao: item.observacao,
                                    });
                                  }
                                }}
                                placeholder="Digite a resposta (até 1.000 caracteres)..."
                                className="w-full lg:w-80 rounded border border-light-outline-variant bg-light-surface px-gutter-sm py-gutter-xs font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary disabled:opacity-60"
                              />
                            ) : item.tipo_resposta === 'SIM_NAO' ? (
                              <div className="grid grid-cols-2 gap-gutter-xs w-full lg:w-80">
                                {SIM_NAO_OPTIONS.map((opt) => {
                                  const selected =
                                    (item.resposta ?? '').toUpperCase() === opt.value;
                                  return (
                                    <button
                                      key={opt.value}
                                      type="button"
                                      disabled={!editable || isSaving}
                                      aria-pressed={selected}
                                      onClick={() =>
                                        void onResponderItem(item, {
                                          resposta: opt.value,
                                          observacao: item.observacao,
                                        })
                                      }
                                      className={`min-h-[40px] rounded px-gutter-xs py-gutter-xs border font-label text-label-md transition-colors duration-state-change ease-state-change disabled:opacity-60 ${
                                        selected
                                          ? opt.selectedClass
                                          : `bg-light-surface-container-lowest text-light-on-surface-variant border-light-outline-variant ${opt.hoverClass}`
                                      }`}
                                    >
                                      {opt.label}
                                    </button>
                                  );
                                })}
                              </div>
                            ) : (
                              <div className="grid grid-cols-4 gap-gutter-xs w-full lg:w-80">
                                {CHOICE_OPTIONS.map((opt) => {
                                  const selected =
                                    (item.resposta ?? '').toUpperCase() === opt.value;
                                  return (
                                    <button
                                      key={opt.value}
                                      type="button"
                                      disabled={!editable || isSaving}
                                      aria-pressed={selected}
                                      onClick={() =>
                                        void onResponderItem(item, {
                                          resposta: opt.value,
                                          observacao: item.observacao,
                                        })
                                      }
                                      className={`min-h-[40px] rounded px-gutter-xs py-gutter-xs border font-label text-label-md transition-colors duration-state-change ease-state-change disabled:opacity-60 ${
                                        selected
                                          ? opt.selectedClass
                                          : `bg-light-surface-container-lowest text-light-on-surface-variant border-light-outline-variant ${opt.hoverClass}`
                                      }`}
                                    >
                                      {opt.label}
                                    </button>
                                  );
                                })}
                              </div>
                            )}

                            <button
                              type="button"
                              onClick={() =>
                                setOpenNotes((prev) => ({
                                  ...prev,
                                  [item.cod_item_categoria]: !noteVisible,
                                }))
                              }
                              aria-label={hasNote ? 'Editar observação' : 'Adicionar observação'}
                              className={`hidden lg:inline-flex items-center justify-center w-9 h-9 rounded shrink-0 transition-colors duration-state-change ease-state-change ${
                                hasNote || noteVisible
                                  ? 'text-light-primary bg-light-secondary-container'
                                  : 'text-light-on-surface-variant hover:bg-light-surface-container-low'
                              }`}
                            >
                              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                                edit_note
                              </span>
                            </button>

                            {editable && onDeleteItem && (
                              <button
                                type="button"
                                onClick={() => void onDeleteItem(item)}
                                aria-label="Excluir item"
                                className="hidden lg:inline-flex items-center justify-center w-9 h-9 rounded text-light-error hover:bg-light-error-container shrink-0"
                              >
                                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                                  delete
                                </span>
                              </button>
                            )}
                          </div>
                        </div>

                        {noteVisible && (
                          <div>
                            <input
                              type="text"
                              disabled={!editable}
                              value={noteValue}
                              onChange={(e) =>
                                setNoteDrafts((prev) => ({
                                  ...prev,
                                  [item.cod_item_categoria]: e.target.value,
                                }))
                              }
                              onBlur={() => void handleSaveNote()}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.currentTarget.blur();
                                }
                              }}
                              placeholder="Adicionar observação rápida..."
                              className="w-full rounded border border-light-outline-variant bg-light-surface px-gutter-sm py-gutter-xs font-body text-body-sm text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary disabled:opacity-60"
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {/* Adicionar item manual dentro desta categoria */}
                  {editable && onAddItem && (
                    <div className="px-gutter-md lg:px-gutter-lg py-gutter-sm bg-light-surface/60">
                      {addingItemCatId !== cat.cod_categoria_checklist ? (
                        <button
                          type="button"
                          onClick={() => {
                            setAddingItemCatId(cat.cod_categoria_checklist);
                            setNewItemDesc('');
                            setNewItemType('CONFORME_NAO_CONFORME');
                            setNewItemFotoObrig('N');
                          }}
                          className="inline-flex items-center gap-gutter-xs text-light-primary hover:underline font-label text-label-md"
                        >
                          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                            add_circle_outline
                          </span>
                          Adicionar Item nesta categoria
                        </button>
                      ) : (
                        <form
                          onSubmit={(e) => void handleSubmitNewItem(e, cat.cod_categoria_checklist)}
                          className="grid grid-cols-1 md:grid-cols-12 gap-gutter-sm items-center py-gutter-xs"
                        >
                          <input
                            type="text"
                            autoFocus
                            value={newItemDesc}
                            onChange={(e) => setNewItemDesc(e.target.value)}
                            placeholder="Descrição do novo item..."
                            className="md:col-span-5 rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-xs font-body text-body-md text-light-on-surface"
                          />
                          <select
                            value={newItemType ?? 'NULL'}
                            onChange={(e) => {
                              const raw = e.target.value;
                              const nextType: TipoRespostaExecucao =
                                raw === 'NULL' ? null : (raw as NonNullable<TipoRespostaExecucao>);
                              setNewItemType(nextType);
                              if (nextType === 'FOTO') setNewItemFotoObrig('S');
                            }}
                            className="md:col-span-3 rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-xs font-body text-body-sm text-light-on-surface"
                          >
                            <option value="CONFORME_NAO_CONFORME">OK / Atenção / Crítico / N/A</option>
                            <option value="SIM_NAO">Sim / Não</option>
                            <option value="FOTO">Foto Obrigatória</option>
                            <option value="TEXTO">Texto Livre</option>
                            <option value="NULL">Informativo (sem resposta)</option>
                          </select>
                          <label className="md:col-span-2 inline-flex items-center gap-gutter-xs cursor-pointer">
                            <input
                              type="checkbox"
                              disabled={newItemType === 'FOTO'}
                              checked={newItemType === 'FOTO' || newItemFotoObrig === 'S'}
                              onChange={(e) =>
                                setNewItemFotoObrig(e.target.checked ? 'S' : 'N')
                              }
                              className="rounded border-light-outline-variant text-light-primary"
                            />
                            <span className="font-label text-label-sm text-light-on-surface-variant">
                              Foto obrig.
                            </span>
                          </label>
                          <div className="md:col-span-2 flex items-center justify-end gap-gutter-xs">
                            <button
                              type="submit"
                              disabled={savingNewItem || newItemDesc.trim().length < 2}
                              className="rounded px-gutter-sm py-gutter-xs bg-light-primary text-light-on-primary disabled:opacity-50 font-label text-label-sm"
                            >
                              {savingNewItem ? '...' : 'Salvar'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setAddingItemCatId(null)}
                              className="rounded px-gutter-sm py-gutter-xs bg-light-surface-container text-light-on-surface font-label text-label-sm"
                            >
                              Cancelar
                            </button>
                          </div>
                        </form>
                      )}
                    </div>
                  )}
                </div>
              )}
            </article>
          );
        })
      )}
    </section>
  );
}
