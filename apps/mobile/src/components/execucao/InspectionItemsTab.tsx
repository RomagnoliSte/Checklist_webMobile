import { useState } from 'react';
import { Alert, Pressable, Text, TextInput, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import {
  themeColors,
  isItemFotoObrigatoria,
  type CategoriaComItens,
  type ItemComFotos,
  type RespostaInspecaoPadrao,
  type TipoRespostaExecucao,
} from '@checklist/shared';

interface InspectionItemsTabProps {
  categorias: CategoriaComItens[];
  editable: boolean;
  savingItemId: number | null;
  mutatingStructure?: boolean;
  onResponderItem: (
    item: ItemComFotos,
    payload: { resposta?: string | null; observacao?: string | null },
  ) => Promise<void>;
  onGoToRequiredPhotos?: () => void;
  onAdicionarCategoria?: (titulo: string) => Promise<void>;
  onRenomearCategoria?: (codCategoria: number, titulo: string) => Promise<void>;
  onExcluirCategoria?: (codCategoria: number) => Promise<void>;
  onAdicionarItem?: (
    codCategoria: number,
    payload: {
      descricao: string;
      tipo_resposta: TipoRespostaExecucao;
      foto_obrigatoria: 'S' | 'N';
    },
  ) => Promise<void>;
  onExcluirItem?: (codItemCategoria: number) => Promise<void>;
}

const CHOICE_OPTIONS: Array<{
  value: RespostaInspecaoPadrao;
  label: string;
  selectedBg: string;
  selectedBorder: string;
  selectedText: string;
}> = [
  {
    value: 'OK',
    label: 'OK',
    selectedBg: 'bg-status-success',
    selectedBorder: 'border-status-success',
    selectedText: 'text-on-status-success',
  },
  {
    value: 'ATENCAO',
    label: 'Atenção',
    selectedBg: 'bg-status-warning',
    selectedBorder: 'border-status-warning',
    selectedText: 'text-on-status-warning',
  },
  {
    value: 'CRITICO',
    label: 'Crítico',
    selectedBg: 'bg-light-error',
    selectedBorder: 'border-light-error',
    selectedText: 'text-light-on-error',
  },
  {
    value: 'NA',
    label: 'N/A',
    selectedBg: 'bg-light-secondary',
    selectedBorder: 'border-light-secondary',
    selectedText: 'text-light-on-secondary',
  },
];

const SIM_NAO_OPTIONS: Array<{
  value: 'SIM' | 'NAO';
  label: string;
  selectedBg: string;
  selectedBorder: string;
  selectedText: string;
}> = [
  {
    value: 'SIM',
    label: 'Sim',
    selectedBg: 'bg-status-success',
    selectedBorder: 'border-status-success',
    selectedText: 'text-on-status-success',
  },
  {
    value: 'NAO',
    label: 'Não',
    selectedBg: 'bg-light-error',
    selectedBorder: 'border-light-error',
    selectedText: 'text-light-on-error',
  },
];

const NEW_ITEM_TIPO_OPTIONS: Array<{
  value: TipoRespostaExecucao;
  label: string;
}> = [
  { value: 'CONFORME_NAO_CONFORME', label: 'OK / Atenção / Crítico / N/A' },
  { value: 'SIM_NAO', label: 'Sim / Não' },
  { value: 'TEXTO', label: 'Texto livre' },
  { value: 'FOTO', label: 'Foto obrigatória' },
  { value: null, label: 'Informativo (sem resposta)' },
];

function getCategoryIcon(titulo: string): keyof typeof MaterialIcons.glyphMap {
  const lower = titulo.toLowerCase();
  if (lower.includes('ilumina')) return 'lightbulb';
  if (lower.includes('interior') || lower.includes('painel')) return 'speed';
  if (lower.includes('pneu') || lower.includes('roda')) return 'tire-repair';
  if (lower.includes('motor') || lower.includes('níve') || lower.includes('nive')) return 'oil-barrel';
  if (lower.includes('foto')) return 'photo-camera';
  if (lower.includes('lataria') || lower.includes('funilaria')) return 'directions-car';
  return 'fact-check';
}

export function InspectionItemsTab({
  categorias,
  editable,
  savingItemId,
  mutatingStructure = false,
  onResponderItem,
  onGoToRequiredPhotos,
  onAdicionarCategoria,
  onRenomearCategoria,
  onExcluirCategoria,
  onAdicionarItem,
  onExcluirItem,
}: InspectionItemsTabProps) {
  const visibleCategories = editable
    ? categorias
    : categorias.filter((cat) => cat.itens.length > 0);

  const [expandedMap, setExpandedMap] = useState<Record<number, boolean>>(() => {
    const initial: Record<number, boolean> = {};
    categorias.forEach((cat, idx) => {
      initial[cat.cod_categoria_checklist] = idx < 2;
    });
    return initial;
  });

  const [openNotes, setOpenNotes] = useState<Record<number, boolean>>({});
  const [noteDrafts, setNoteDrafts] = useState<Record<number, string>>({});

  // Adicionar categoria manual
  const [addingCategory, setAddingCategory] = useState(false);
  const [newCategoryTitle, setNewCategoryTitle] = useState('');

  // Renomear categoria
  const [renamingCatId, setRenamingCatId] = useState<number | null>(null);
  const [renameCatDraft, setRenameCatDraft] = useState('');

  // Adicionar item manual em uma categoria
  const [addingItemCatId, setAddingItemCatId] = useState<number | null>(null);
  const [newItemDesc, setNewItemDesc] = useState('');
  const [newItemTipo, setNewItemTipo] = useState<TipoRespostaExecucao>('CONFORME_NAO_CONFORME');
  const [newItemFotoObrig, setNewItemFotoObrig] = useState<'S' | 'N'>('N');

  const handleSubmitNewCategory = async () => {
    const title = newCategoryTitle.trim();
    if (!title || !onAdicionarCategoria) return;
    await onAdicionarCategoria(title);
    setNewCategoryTitle('');
    setAddingCategory(false);
  };

  const handleSubmitRenameCategory = async (codCategoria: number) => {
    const title = renameCatDraft.trim();
    if (!title || !onRenomearCategoria) return;
    await onRenomearCategoria(codCategoria, title);
    setRenamingCatId(null);
    setRenameCatDraft('');
  };

  const handleConfirmDeleteCategory = (cat: CategoriaComItens) => {
    if (!onExcluirCategoria) return;
    Alert.alert(
      'Excluir categoria?',
      `A categoria "${cat.titulo}", seus ${cat.itens.length} item(ns) e fotos vinculadas serão removidos desta vistoria.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Excluir',
          style: 'destructive',
          onPress: () => void onExcluirCategoria(cat.cod_categoria_checklist),
        },
      ],
    );
  };

  const handleSubmitNewItem = async (codCategoria: number) => {
    const desc = newItemDesc.trim();
    if (!desc || !onAdicionarItem) return;
    await onAdicionarItem(codCategoria, {
      descricao: desc,
      tipo_resposta: newItemTipo,
      foto_obrigatoria: newItemTipo === 'FOTO' ? 'S' : newItemFotoObrig,
    });
    setNewItemDesc('');
    setNewItemTipo('CONFORME_NAO_CONFORME');
    setNewItemFotoObrig('N');
    setAddingItemCatId(null);
  };

  const handleConfirmDeleteItem = (item: ItemComFotos) => {
    if (!onExcluirItem) return;
    Alert.alert(
      'Excluir item?',
      `O item "${item.descricao}" e suas fotos vinculadas serão removidos desta vistoria.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Excluir',
          style: 'destructive',
          onPress: () => void onExcluirItem(item.cod_item_categoria),
        },
      ],
    );
  };

  return (
    <View className="gap-gutter-md">
      {visibleCategories.length === 0 ? (
        <View className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-xl items-center gap-gutter-sm">
          <MaterialIcons
            name="fact-check"
            size={36}
            color={themeColors['light-secondary']}
          />
          <Text className="text-title-md font-bold text-light-on-surface text-center">
            Nenhum item configurado
          </Text>
        </View>
      ) : null}

      {visibleCategories.map((cat, idx) => {
        const isExpanded = expandedMap[cat.cod_categoria_checklist] ?? idx < 2;
        const requiredItems = cat.itens.filter((i) => i.tipo_resposta !== null);
        const total = requiredItems.length;
        const answered = requiredItems.filter((i) =>
          i.tipo_resposta === 'FOTO'
            ? i.fotos.length > 0
            : Boolean(i.resposta && i.resposta.trim().length > 0),
        ).length;
        const allDone = answered === total && total > 0;
        const isManualCategory = cat.cod_modelo_categoria === null;
        const isRenaming = renamingCatId === cat.cod_categoria_checklist;

        return (
          <View
            key={cat.cod_categoria_checklist}
            className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant overflow-hidden"
          >
            {/* Category Header */}
            <View
              className={`px-gutter-md py-gutter-md bg-light-surface-container-low gap-gutter-sm ${
                isExpanded ? 'border-b border-light-outline-variant' : ''
              }`}
            >
              {isRenaming ? (
                <View className="flex-row items-center gap-gutter-xs">
                  <TextInput
                    value={renameCatDraft}
                    onChangeText={setRenameCatDraft}
                    maxLength={120}
                    autoFocus
                    placeholder="Novo título da categoria"
                    placeholderTextColor={themeColors['light-on-surface-variant']}
                    className="flex-1 rounded border border-light-primary bg-light-surface px-gutter-sm py-gutter-xs text-body-md text-light-on-surface"
                  />
                  <Pressable
                    disabled={mutatingStructure || !renameCatDraft.trim()}
                    onPress={() => void handleSubmitRenameCategory(cat.cod_categoria_checklist)}
                    className="rounded px-gutter-sm py-gutter-xs bg-light-primary"
                  >
                    <Text className="text-label-md font-semibold text-light-on-primary">
                      Salvar
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setRenamingCatId(null)}
                    className="rounded px-gutter-sm py-gutter-xs border border-light-outline-variant bg-light-surface"
                  >
                    <Text className="text-label-md font-semibold text-light-on-surface">
                      Cancelar
                    </Text>
                  </Pressable>
                </View>
              ) : (
                <Pressable
                  accessibilityRole="button"
                  onPress={() =>
                    setExpandedMap((prev) => ({
                      ...prev,
                      [cat.cod_categoria_checklist]: !isExpanded,
                    }))
                  }
                  className="flex-row items-center justify-between gap-gutter-sm"
                >
                  <View className="flex-row items-center gap-gutter-sm flex-1">
                    <MaterialIcons
                      name={getCategoryIcon(cat.titulo)}
                      size={20}
                      color={themeColors['light-primary']}
                    />
                    <View className="flex-1 flex-row items-center flex-wrap gap-gutter-xs">
                      <Text className="text-title-md font-bold text-light-on-surface">
                        {cat.titulo}
                      </Text>
                      {isManualCategory ? (
                        <View className="rounded px-gutter-xs py-[2px] bg-badge-neutral-bg">
                          <Text className="text-label-sm font-semibold text-on-badge-neutral-bg">
                            Manual
                          </Text>
                        </View>
                      ) : null}
                    </View>
                  </View>

                  <View className="flex-row items-center gap-gutter-xs">
                    {total > 0 ? (
                      <View
                        className={`rounded px-gutter-sm py-gutter-xs ${
                          allDone ? 'bg-status-success-bg' : 'bg-status-progress-bg'
                        }`}
                      >
                        <Text
                          className={`text-label-md font-semibold ${
                            allDone
                              ? 'text-on-status-success-bg'
                              : 'text-on-status-progress-bg'
                          }`}
                        >
                          {answered}/{total}
                        </Text>
                      </View>
                    ) : null}

                    {editable && onRenomearCategoria ? (
                      <Pressable
                        accessibilityLabel="Renomear categoria"
                        disabled={mutatingStructure}
                        onPress={() => {
                          setRenamingCatId(cat.cod_categoria_checklist);
                          setRenameCatDraft(cat.titulo);
                        }}
                        className="w-8 h-8 rounded items-center justify-center active:bg-light-surface-container"
                      >
                        <MaterialIcons
                          name="edit"
                          size={18}
                          color={themeColors['light-on-surface-variant']}
                        />
                      </Pressable>
                    ) : null}

                    {editable && onExcluirCategoria ? (
                      <Pressable
                        accessibilityLabel="Excluir categoria"
                        disabled={mutatingStructure}
                        onPress={() => handleConfirmDeleteCategory(cat)}
                        className="w-8 h-8 rounded items-center justify-center active:bg-light-error-container"
                      >
                        <MaterialIcons
                          name="delete-outline"
                          size={18}
                          color={themeColors['light-error']}
                        />
                      </Pressable>
                    ) : null}

                    <MaterialIcons
                      name={isExpanded ? 'expand-less' : 'expand-more'}
                      size={22}
                      color={themeColors['light-on-surface-variant']}
                    />
                  </View>
                </Pressable>
              )}
            </View>

            {/* Category Items */}
            {isExpanded ? (
              <View>
                {cat.itens.length === 0 ? (
                  <View className="p-gutter-md">
                    <Text className="text-body-sm text-light-on-surface-variant">
                      Nenhum item nesta categoria ainda.
                    </Text>
                  </View>
                ) : null}

                {cat.itens.map((item, itemIdx) => {
                  const isManualItem = item.cod_modelo_item === null;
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

                  // Item FOTO: exibido apenas de forma informativa orientando usar a aba de Fotos Obrigatórias
                  if (item.tipo_resposta === 'FOTO') {
                    const hasPhoto = item.fotos.length > 0;
                    return (
                      <View
                        key={item.cod_item_categoria}
                        className={`p-gutter-md gap-gutter-sm ${
                          itemIdx > 0 ? 'border-t border-light-surface-container' : ''
                        }`}
                      >
                        <View className="flex-row items-start justify-between gap-gutter-sm">
                          <View className="flex-row items-start gap-gutter-sm flex-1">
                            <MaterialIcons
                              name={hasPhoto ? 'check-circle' : 'photo-camera'}
                              size={20}
                              color={
                                hasPhoto
                                  ? themeColors['status-success']
                                  : themeColors['status-info']
                              }
                            />
                            <View className="flex-1 gap-gutter-xs">
                              <View className="flex-row items-center flex-wrap gap-gutter-xs">
                                <Text className="text-body-md text-light-on-surface">
                                  {item.descricao}
                                </Text>
                                {isManualItem ? (
                                  <View className="rounded px-gutter-xs py-[1px] bg-badge-neutral-bg">
                                    <Text className="text-label-sm font-semibold text-on-badge-neutral-bg">
                                      Manual
                                    </Text>
                                  </View>
                                ) : null}
                              </View>
                              <Text className="text-body-sm text-light-on-surface-variant">
                                {hasPhoto
                                  ? 'Foto obrigatória registrada — confira na aba Fotos Obrigatórias.'
                                  : 'Foto obrigatória — use a aba Fotos Obrigatórias para capturar.'}
                              </Text>
                            </View>
                          </View>

                          {editable && onExcluirItem ? (
                            <Pressable
                              accessibilityLabel="Excluir item"
                              disabled={mutatingStructure}
                              onPress={() => handleConfirmDeleteItem(item)}
                              className="w-8 h-8 rounded items-center justify-center active:bg-light-error-container"
                            >
                              <MaterialIcons
                                name="delete-outline"
                                size={18}
                                color={themeColors['light-error']}
                              />
                            </Pressable>
                          ) : null}
                        </View>

                        {onGoToRequiredPhotos ? (
                          <Pressable
                            accessibilityRole="button"
                            onPress={onGoToRequiredPhotos}
                            className={`self-start flex-row items-center gap-gutter-xs rounded px-gutter-sm py-gutter-xs border ${
                              hasPhoto
                                ? 'bg-status-success-bg border-status-success'
                                : 'bg-status-info-bg border-light-outline-variant'
                            }`}
                          >
                            <MaterialIcons
                              name="photo-camera"
                              size={15}
                              color={
                                hasPhoto
                                  ? themeColors['on-status-success-bg']
                                  : themeColors['on-status-info-bg']
                              }
                            />
                            <Text
                              className={`text-label-md font-semibold ${
                                hasPhoto
                                  ? 'text-on-status-success-bg'
                                  : 'text-on-status-info-bg'
                              }`}
                            >
                              {hasPhoto ? 'Ver na aba Fotos' : 'Ir para aba Fotos'}
                            </Text>
                          </Pressable>
                        ) : null}
                      </View>
                    );
                  }

                  return (
                    <View
                      key={item.cod_item_categoria}
                      className={`p-gutter-md gap-gutter-sm ${
                        itemIdx > 0 ? 'border-t border-light-surface-container' : ''
                      }`}
                    >
                      <View className="flex-row items-center justify-between gap-gutter-sm">
                        <View className="flex-1 gap-gutter-xs">
                          <View className="flex-row items-center flex-wrap gap-gutter-xs">
                            <Text className="text-body-md text-light-on-surface">
                              {item.descricao}
                            </Text>
                            {isManualItem ? (
                              <View className="rounded px-gutter-xs py-[1px] bg-badge-neutral-bg">
                                <Text className="text-label-sm font-semibold text-on-badge-neutral-bg">
                                  Manual
                                </Text>
                              </View>
                            ) : null}
                            {item.tipo_resposta === null ? (
                              <View className="rounded px-gutter-xs py-[1px] bg-status-info-bg">
                                <Text className="text-label-sm font-semibold text-on-status-info-bg">
                                  Informativo (opcional)
                                </Text>
                              </View>
                            ) : null}
                          </View>

                          {requiresPhoto ? (
                            <Pressable
                              onPress={onGoToRequiredPhotos}
                              className="flex-row items-center gap-gutter-xs self-start rounded px-gutter-xs py-[2px] bg-status-info-bg"
                            >
                              <MaterialIcons
                                name="photo-camera"
                                size={12}
                                color={themeColors['on-status-info-bg']}
                              />
                              <Text className="text-label-sm font-semibold text-on-status-info-bg">
                                Foto obrigatória — use a aba Fotos
                              </Text>
                            </Pressable>
                          ) : null}
                        </View>

                        <View className="flex-row items-center gap-1">
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={
                              hasNote ? 'Editar observação' : 'Adicionar observação'
                            }
                            onPress={() =>
                              setOpenNotes((prev) => ({
                                ...prev,
                                [item.cod_item_categoria]: !noteVisible,
                              }))
                            }
                            className={`w-9 h-9 rounded items-center justify-center ${
                              hasNote || noteVisible
                                ? 'bg-light-secondary-container'
                                : 'active:bg-light-surface-container-low'
                            }`}
                          >
                            <MaterialIcons
                              name="edit-note"
                              size={20}
                              color={
                                hasNote || noteVisible
                                  ? themeColors['light-primary']
                                  : themeColors['light-on-surface-variant']
                              }
                            />
                          </Pressable>

                          {editable && onExcluirItem ? (
                            <Pressable
                              accessibilityLabel="Excluir item"
                              disabled={mutatingStructure}
                              onPress={() => handleConfirmDeleteItem(item)}
                              className="w-9 h-9 rounded items-center justify-center active:bg-light-error-container"
                            >
                              <MaterialIcons
                                name="delete-outline"
                                size={19}
                                color={themeColors['light-error']}
                              />
                            </Pressable>
                          ) : null}
                        </View>
                      </View>

                      {item.tipo_resposta === null ? (
                        <Text className="text-body-sm text-light-on-surface-variant">
                          Item informativo/visual — não exige resposta para concluir. Use o ícone ao lado para anotar observações se desejar.
                        </Text>
                      ) : item.tipo_resposta === 'TEXTO' ? (
                        <TextInput
                          editable={editable && !isSaving}
                          defaultValue={item.resposta ?? ''}
                          maxLength={1000}
                          onEndEditing={(e) => {
                            const val = e.nativeEvent.text.trim();
                            if (val !== (item.resposta ?? '')) {
                              void onResponderItem(item, {
                                resposta: val || null,
                                observacao: item.observacao,
                              });
                            }
                          }}
                          placeholder="Digite a resposta..."
                          placeholderTextColor={themeColors['light-on-surface-variant']}
                          className="rounded border border-light-outline-variant bg-light-surface px-gutter-sm py-gutter-xs text-body-md text-light-on-surface"
                        />
                      ) : item.tipo_resposta === 'SIM_NAO' ? (
                        <View className="flex-row gap-gutter-xs">
                          {SIM_NAO_OPTIONS.map((opt) => {
                            const selected =
                              (item.resposta ?? '').toUpperCase() === opt.value;
                            return (
                              <Pressable
                                key={opt.value}
                                accessibilityRole="button"
                                accessibilityState={{ selected }}
                                disabled={!editable || isSaving}
                                onPress={() =>
                                  void onResponderItem(item, {
                                    resposta: opt.value,
                                    observacao: item.observacao,
                                  })
                                }
                                className={`flex-1 min-h-[40px] rounded px-gutter-xs py-gutter-xs border items-center justify-center ${
                                  selected
                                    ? `${opt.selectedBg} ${opt.selectedBorder}`
                                    : 'bg-light-surface-container-lowest border-light-outline-variant'
                                }`}
                              >
                                <Text
                                  className={`text-label-md font-semibold ${
                                    selected
                                      ? opt.selectedText
                                      : 'text-light-on-surface-variant'
                                  }`}
                                >
                                  {opt.label}
                                </Text>
                              </Pressable>
                            );
                          })}
                        </View>
                      ) : (
                        <View className="flex-row gap-gutter-xs">
                          {CHOICE_OPTIONS.map((opt) => {
                            const selected =
                              (item.resposta ?? '').toUpperCase() === opt.value;
                            return (
                              <Pressable
                                key={opt.value}
                                accessibilityRole="button"
                                accessibilityState={{ selected }}
                                disabled={!editable || isSaving}
                                onPress={() =>
                                  void onResponderItem(item, {
                                    resposta: opt.value,
                                    observacao: item.observacao,
                                  })
                                }
                                className={`flex-1 min-h-[40px] rounded px-gutter-xs py-gutter-xs border items-center justify-center ${
                                  selected
                                    ? `${opt.selectedBg} ${opt.selectedBorder}`
                                    : 'bg-light-surface-container-lowest border-light-outline-variant'
                                }`}
                              >
                                <Text
                                  numberOfLines={1}
                                  className={`text-label-md font-semibold ${
                                    selected
                                      ? opt.selectedText
                                      : 'text-light-on-surface-variant'
                                  }`}
                                >
                                  {opt.label}
                                </Text>
                              </Pressable>
                            );
                          })}
                        </View>
                      )}

                      {noteVisible ? (
                        <TextInput
                          editable={editable}
                          value={noteValue}
                          onChangeText={(txt) =>
                            setNoteDrafts((prev) => ({
                              ...prev,
                              [item.cod_item_categoria]: txt,
                            }))
                          }
                          onBlur={() => void handleSaveNote()}
                          returnKeyType="done"
                          placeholder="Adicionar observação rápida..."
                          placeholderTextColor={themeColors['light-on-surface-variant']}
                          className="rounded border border-light-outline-variant bg-light-surface px-gutter-sm py-gutter-xs text-body-sm text-light-on-surface"
                        />
                      ) : null}
                    </View>
                  );
                })}

                {/* Adicionar Item Manual na Categoria */}
                {editable && onAdicionarItem ? (
                  <View className="p-gutter-md border-t border-light-surface-container bg-light-surface-container-low/40">
                    {addingItemCatId === cat.cod_categoria_checklist ? (
                      <View className="gap-gutter-sm">
                        <Text className="text-label-md font-semibold text-light-on-surface">
                          Novo item manual nesta categoria
                        </Text>
                        <TextInput
                          value={newItemDesc}
                          onChangeText={setNewItemDesc}
                          maxLength={255}
                          placeholder="Descrição do item..."
                          placeholderTextColor={themeColors['light-on-surface-variant']}
                          className="rounded border border-light-outline-variant bg-light-surface px-gutter-sm py-gutter-xs text-body-md text-light-on-surface"
                        />
                        <View className="flex-row flex-wrap gap-gutter-xs">
                          {NEW_ITEM_TIPO_OPTIONS.map((opt) => {
                            const selected = newItemTipo === opt.value;
                            return (
                              <Pressable
                                key={String(opt.value)}
                                onPress={() => {
                                  setNewItemTipo(opt.value);
                                  if (opt.value === 'FOTO') setNewItemFotoObrig('S');
                                }}
                                className={`rounded px-gutter-sm py-gutter-xs border ${
                                  selected
                                    ? 'bg-light-primary border-light-primary'
                                    : 'bg-light-surface border-light-outline-variant'
                                }`}
                              >
                                <Text
                                  className={`text-label-sm font-semibold ${
                                    selected
                                      ? 'text-light-on-primary'
                                      : 'text-light-on-surface'
                                  }`}
                                >
                                  {opt.label}
                                </Text>
                              </Pressable>
                            );
                          })}
                        </View>

                        {newItemTipo !== 'FOTO' ? (
                          <Pressable
                            onPress={() =>
                              setNewItemFotoObrig((prev) => (prev === 'S' ? 'N' : 'S'))
                            }
                            className="flex-row items-center gap-gutter-xs py-1"
                          >
                            <MaterialIcons
                              name={
                                newItemFotoObrig === 'S'
                                  ? 'check-box'
                                  : 'check-box-outline-blank'
                              }
                              size={20}
                              color={themeColors['light-primary']}
                            />
                            <Text className="text-body-sm text-light-on-surface">
                              Exigir foto obrigatória
                            </Text>
                          </Pressable>
                        ) : null}

                        <View className="flex-row justify-end gap-gutter-xs">
                          <Pressable
                            onPress={() => {
                              setAddingItemCatId(null);
                              setNewItemDesc('');
                            }}
                            className="rounded px-gutter-md py-gutter-xs border border-light-outline-variant bg-light-surface"
                          >
                            <Text className="text-label-md font-semibold text-light-on-surface">
                              Cancelar
                            </Text>
                          </Pressable>
                          <Pressable
                            disabled={mutatingStructure || !newItemDesc.trim()}
                            onPress={() =>
                              void handleSubmitNewItem(cat.cod_categoria_checklist)
                            }
                            className="rounded px-gutter-md py-gutter-xs bg-light-primary"
                          >
                            <Text className="text-label-md font-semibold text-light-on-primary">
                              Adicionar Item
                            </Text>
                          </Pressable>
                        </View>
                      </View>
                    ) : (
                      <Pressable
                        onPress={() => {
                          setAddingItemCatId(cat.cod_categoria_checklist);
                          setNewItemDesc('');
                          setNewItemTipo('CONFORME_NAO_CONFORME');
                          setNewItemFotoObrig('N');
                        }}
                        className="flex-row items-center gap-gutter-xs self-start py-1"
                      >
                        <MaterialIcons
                          name="add-circle-outline"
                          size={18}
                          color={themeColors['light-primary']}
                        />
                        <Text className="text-label-md font-semibold text-light-primary">
                          Adicionar item nesta categoria
                        </Text>
                      </Pressable>
                    )}
                  </View>
                ) : null}
              </View>
            ) : null}
          </View>
        );
      })}

      {/* Adicionar Nova Categoria na Vistoria */}
      {editable && onAdicionarCategoria ? (
        <View className="rounded-md bg-light-surface-container-lowest border border-dashed border-light-outline-variant p-gutter-md">
          {addingCategory ? (
            <View className="gap-gutter-sm">
              <Text className="text-label-lg font-semibold text-light-on-surface">
                Nova categoria manual na vistoria
              </Text>
              <TextInput
                value={newCategoryTitle}
                onChangeText={setNewCategoryTitle}
                maxLength={120}
                placeholder="Ex.: Acessórios extras do cliente"
                placeholderTextColor={themeColors['light-on-surface-variant']}
                className="rounded border border-light-outline-variant bg-light-surface px-gutter-sm py-gutter-xs text-body-md text-light-on-surface"
              />
              <View className="flex-row justify-end gap-gutter-xs">
                <Pressable
                  onPress={() => {
                    setAddingCategory(false);
                    setNewCategoryTitle('');
                  }}
                  className="rounded px-gutter-md py-gutter-xs border border-light-outline-variant bg-light-surface"
                >
                  <Text className="text-label-md font-semibold text-light-on-surface">
                    Cancelar
                  </Text>
                </Pressable>
                <Pressable
                  disabled={mutatingStructure || !newCategoryTitle.trim()}
                  onPress={() => void handleSubmitNewCategory()}
                  className="rounded px-gutter-md py-gutter-xs bg-light-primary"
                >
                  <Text className="text-label-md font-semibold text-light-on-primary">
                    Criar Categoria
                  </Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <Pressable
              onPress={() => setAddingCategory(true)}
              className="flex-row items-center justify-center gap-gutter-xs py-1"
            >
              <MaterialIcons
                name="add"
                size={20}
                color={themeColors['light-primary']}
              />
              <Text className="text-label-lg font-semibold text-light-primary">
                Adicionar Categoria na Vistoria
              </Text>
            </Pressable>
          )}
        </View>
      ) : null}
    </View>
  );
}
