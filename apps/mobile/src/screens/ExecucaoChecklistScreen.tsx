import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import {
  themeColors,
  NIVEIS_COMBUSTIVEL,
  type NivelCombustivel,
} from '@checklist/shared';
import { useChecklistExecution } from '../hooks/useChecklistExecution';
import { ExecutionHeader } from '../components/execucao/ExecutionHeader';
import { InspectionItemsTab } from '../components/execucao/InspectionItemsTab';
import { RequiredPhotosTab } from '../components/execucao/RequiredPhotosTab';
import { FreePhotosTab } from '../components/execucao/FreePhotosTab';
import { PendingCompletionModal } from '../components/execucao/PendingCompletionModal';
import { ToastBanner } from '../components/ui/ToastBanner';

const COMBUSTIVEL_LABELS: Record<NivelCombustivel, string> = {
  RESERVA: 'Reserva',
  '1/4': '1/4',
  '1/2': '1/2',
  '3/4': '3/4',
  CHEIO: 'Cheio',
};

function parseKm(raw: string): number | null {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return null;
  const num = Number(digits);
  return Number.isFinite(num) && num >= 0 ? num : null;
}

function formatKmInput(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  return Number(digits).toLocaleString('pt-BR');
}

interface ExecucaoChecklistScreenProps {
  codChecklist: number;
  onBack: () => void;
}

export function ExecucaoChecklistScreen({
  codChecklist,
  onBack,
}: ExecucaoChecklistScreenProps) {
  const [detailsOpen, setDetailsOpen] = useState(false);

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
    mutatingStructure,
    savingHeader,
    finishing,
    kmDraft,
    setKmDraft,
    obsGeralDraft,
    setObsGeralDraft,
    pendentesFoto,
    pendentesResposta,
    clearPendingModal,
    highlightedPendingIds,
    toast,
    dismissToast,
    handleSaveHeaderField,
    handleRevokeClientLink,
    handleCancelChecklist,
    handleResponderItem,
    handleAdicionarCategoria,
    handleRenomearCategoria,
    handleExcluirCategoria,
    handleAdicionarItem,
    handleExcluirItem,
    handlePickAndUploadRequiredPhoto,
    handleAddFreePhoto,
    handleUpdateFreePhotoDescription,
    handleDeleteFreePhoto,
    handleFinish,
  } = useChecklistExecution(codChecklist);

  if (loading) {
    return (
      <View className="flex-1 bg-light-surface items-center justify-center gap-gutter-sm">
        <ActivityIndicator size="large" color={themeColors['light-primary']} />
        <Text className="text-body-md text-light-on-surface-variant">
          Carregando checklist...
        </Text>
      </View>
    );
  }

  if (errorMsg || !checklist) {
    return (
      <View className="flex-1 bg-light-surface items-center justify-center p-gutter-lg">
        <View className="w-full max-w-md rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-xl items-center gap-gutter-md">
          <MaterialIcons
            name="error-outline"
            size={40}
            color={themeColors['light-error']}
          />
          <Text className="text-title-lg font-bold text-light-on-surface text-center">
            Checklist indisponível
          </Text>
          <Text className="text-body-md text-light-on-surface-variant text-center">
            {errorMsg ?? 'Checklist não encontrado.'}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={onBack}
            className="flex-row items-center gap-gutter-xs rounded px-gutter-md py-gutter-sm bg-light-primary active:bg-light-primary-container"
          >
            <MaterialIcons
              name="arrow-back"
              size={18}
              color={themeColors['light-on-primary']}
            />
            <Text className="text-label-lg font-semibold text-light-on-primary">
              Voltar ao Dashboard
            </Text>
          </Pressable>
        </View>
      </View>
    );
  }

  const fotosObrigatoriasPendentesCount =
    checklist.progresso.total_fotos_obrigatorias -
    checklist.progresso.fotos_obrigatorias_enviadas;

  const hasActiveClientLink = Boolean(
    checklist.expira_acesso_em && new Date(checklist.expira_acesso_em).getTime() > Date.now(),
  );

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      className="flex-1 bg-light-surface"
    >
      <ExecutionHeader
        checklist={checklist}
        finishing={finishing}
        onBack={onBack}
        onFinish={() => void handleFinish()}
      />

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ padding: 16, paddingBottom: 40, gap: 16 }}
        keyboardShouldPersistTaps="handled"
      >
        {!editable ? (
          <View
            className={`rounded-md border px-gutter-md py-gutter-sm flex-row items-center gap-gutter-sm ${
              checklist.situacao === 'CANCELADO'
                ? 'bg-light-error-container border-light-error'
                : 'bg-status-success-bg border-status-success'
            }`}
          >
            <MaterialIcons
              name="lock"
              size={20}
              color={
                checklist.situacao === 'CANCELADO'
                  ? themeColors['light-on-error-container']
                  : themeColors['on-status-success-bg']
              }
            />
            <Text
              className={`flex-1 text-body-sm ${
                checklist.situacao === 'CANCELADO'
                  ? 'text-light-on-error-container'
                  : 'text-on-status-success-bg'
              }`}
            >
              {checklist.situacao === 'IMPORTADO'
                ? 'Checklist importado em OS/Orçamento — bloqueado para edições.'
                : checklist.situacao === 'CONCLUIDO'
                  ? 'Checklist concluído — bloqueado para novas alterações.'
                  : 'Checklist cancelado — somente leitura.'}
            </Text>
          </View>
        ) : null}

        {/* Dados da Vistoria & Ações */}
        <View className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant overflow-hidden">
          <Pressable
            onPress={() => setDetailsOpen((prev) => !prev)}
            className="px-gutter-md py-gutter-sm bg-light-surface-container-low flex-row items-center justify-between gap-gutter-sm"
          >
            <View className="flex-row items-center gap-gutter-sm flex-1">
              <MaterialIcons
                name="tune"
                size={18}
                color={themeColors['light-primary']}
              />
              <Text className="text-label-lg font-semibold text-light-on-surface flex-1">
                KM, Combustível, Observação Geral &amp; Ações
              </Text>
            </View>
            <View className="flex-row items-center gap-gutter-xs">
              {checklist.nivel_combustivel ? (
                <View className="rounded px-gutter-xs py-[2px] bg-badge-neutral-bg">
                  <Text className="text-label-sm font-semibold text-on-badge-neutral-bg">
                    {COMBUSTIVEL_LABELS[checklist.nivel_combustivel]}
                  </Text>
                </View>
              ) : null}
              <MaterialIcons
                name={detailsOpen ? 'expand-less' : 'expand-more'}
                size={20}
                color={themeColors['light-on-surface-variant']}
              />
            </View>
          </Pressable>

          {detailsOpen ? (
            <View className="p-gutter-md gap-gutter-md border-t border-light-outline-variant">
              <View className="gap-gutter-xs">
                <Text className="text-label-md font-semibold text-light-on-surface">
                  Hodômetro (km)
                </Text>
                <TextInput
                  editable={editable && !savingHeader}
                  keyboardType="numeric"
                  value={kmDraft}
                  onChangeText={(txt) => setKmDraft(formatKmInput(txt))}
                  onBlur={() => {
                    const parsed = parseKm(kmDraft);
                    if (parsed !== checklist.km_atual) {
                      void handleSaveHeaderField({ km_atual: parsed });
                    }
                  }}
                  placeholder="Ex.: 42.180"
                  placeholderTextColor={themeColors['light-on-surface-variant']}
                  className="rounded border border-light-outline-variant bg-light-surface px-gutter-sm py-gutter-xs font-mono text-mono-md text-light-on-surface"
                />
              </View>

              <View className="gap-gutter-xs">
                <Text className="text-label-md font-semibold text-light-on-surface">
                  Nível de Combustível
                </Text>
                <View className="flex-row gap-gutter-xs">
                  {NIVEIS_COMBUSTIVEL.map((nivel) => {
                    const selected = checklist.nivel_combustivel === nivel;
                    return (
                      <Pressable
                        key={nivel}
                        disabled={!editable || savingHeader}
                        onPress={() =>
                          void handleSaveHeaderField({
                            nivel_combustivel: selected ? null : nivel,
                          })
                        }
                        className={`flex-1 rounded py-gutter-xs px-1 border items-center justify-center ${
                          selected
                            ? 'bg-light-primary border-light-primary'
                            : 'bg-light-surface border-light-outline-variant'
                        }`}
                      >
                        <Text
                          numberOfLines={1}
                          className={`text-label-sm font-semibold ${
                            selected ? 'text-light-on-primary' : 'text-light-on-surface'
                          }`}
                        >
                          {COMBUSTIVEL_LABELS[nivel]}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <View className="gap-gutter-xs">
                <Text className="text-label-md font-semibold text-light-on-surface">
                  Observação Geral da Vistoria
                </Text>
                <TextInput
                  editable={editable && !savingHeader}
                  multiline
                  numberOfLines={3}
                  value={obsGeralDraft}
                  onChangeText={setObsGeralDraft}
                  onBlur={() => {
                    const trimmed = obsGeralDraft.trim();
                    if ((checklist.observacao ?? '') !== trimmed) {
                      void handleSaveHeaderField({ observacao: trimmed || null });
                    }
                  }}
                  placeholder="Anote informações gerais sobre o veículo ou entrega..."
                  placeholderTextColor={themeColors['light-on-surface-variant']}
                  textAlignVertical="top"
                  className="rounded border border-light-outline-variant bg-light-surface px-gutter-sm py-gutter-xs text-body-sm text-light-on-surface min-h-[72px]"
                />
              </View>

              {editable ? (
                <View className="flex-row flex-wrap gap-gutter-sm pt-gutter-xs border-t border-light-surface-container">
                  {hasActiveClientLink ? (
                    <Pressable
                      disabled={savingHeader}
                      onPress={handleRevokeClientLink}
                      className="flex-row items-center gap-gutter-xs rounded px-gutter-sm py-gutter-xs border border-status-warning bg-status-warning-bg"
                    >
                      <MaterialIcons
                        name="link-off"
                        size={16}
                        color={themeColors['on-status-warning-bg']}
                      />
                      <Text className="text-label-md font-semibold text-on-status-warning-bg">
                        Revogar Link Cliente
                      </Text>
                    </Pressable>
                  ) : null}

                  <Pressable
                    disabled={savingHeader}
                    onPress={handleCancelChecklist}
                    className="flex-row items-center gap-gutter-xs rounded px-gutter-sm py-gutter-xs border border-light-error bg-light-error-container"
                  >
                    <MaterialIcons
                      name="cancel"
                      size={16}
                      color={themeColors['light-on-error-container']}
                    />
                    <Text className="text-label-md font-semibold text-light-on-error-container">
                      Cancelar Vistoria
                    </Text>
                  </Pressable>
                </View>
              ) : null}
            </View>
          ) : null}
        </View>

        {/* Segmented Control Navigation Tabs */}
        <View className="bg-light-surface-container-high p-gutter-xs rounded-md flex-row gap-gutter-xs">
          <Pressable
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTab === 'items' }}
            onPress={() => setActiveTab('items')}
            className={`flex-1 rounded px-gutter-xs py-gutter-sm items-center justify-center border ${
              activeTab === 'items'
                ? 'bg-light-surface-container-lowest border-light-outline-variant'
                : 'bg-transparent border-transparent'
            }`}
          >
            <Text
              numberOfLines={2}
              className={`text-label-md font-semibold text-center ${
                activeTab === 'items'
                  ? 'text-light-primary'
                  : 'text-light-on-surface-variant'
              }`}
            >
              Itens de Inspeção
            </Text>
          </Pressable>

          <Pressable
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTab === 'required-photos' }}
            onPress={() => setActiveTab('required-photos')}
            className={`flex-1 rounded px-gutter-xs py-gutter-sm items-center justify-center border ${
              activeTab === 'required-photos'
                ? 'bg-light-surface-container-lowest border-light-outline-variant'
                : 'bg-transparent border-transparent'
            }`}
          >
            <View className="flex-row items-center justify-center gap-gutter-xs">
              <Text
                numberOfLines={2}
                className={`text-label-md font-semibold text-center ${
                  activeTab === 'required-photos'
                    ? 'text-light-primary'
                    : 'text-light-on-surface-variant'
                }`}
              >
                Fotos Obrigatórias
              </Text>
              {fotosObrigatoriasPendentesCount > 0 && editable ? (
                <View className="min-w-[18px] h-[18px] px-1 rounded-full bg-status-warning-bg items-center justify-center">
                  <Text className="text-[11px] font-semibold text-on-status-warning-bg">
                    {fotosObrigatoriasPendentesCount}
                  </Text>
                </View>
              ) : null}
            </View>
          </Pressable>

          <Pressable
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTab === 'free-photos' }}
            onPress={() => setActiveTab('free-photos')}
            className={`flex-1 rounded px-gutter-xs py-gutter-sm items-center justify-center border ${
              activeTab === 'free-photos'
                ? 'bg-light-surface-container-lowest border-light-outline-variant'
                : 'bg-transparent border-transparent'
            }`}
          >
            <Text
              numberOfLines={2}
              className={`text-label-md font-semibold text-center ${
                activeTab === 'free-photos'
                  ? 'text-light-primary'
                  : 'text-light-on-surface-variant'
              }`}
            >
              Fotos Livres &amp; Avarias
            </Text>
          </Pressable>
        </View>

        {activeTab === 'items' ? (
          <InspectionItemsTab
            categorias={checklist.categorias}
            editable={editable}
            savingItemId={savingItemId}
            mutatingStructure={mutatingStructure}
            onResponderItem={handleResponderItem}
            onGoToRequiredPhotos={() => setActiveTab('required-photos')}
            onAdicionarCategoria={handleAdicionarCategoria}
            onRenomearCategoria={handleRenomearCategoria}
            onExcluirCategoria={handleExcluirCategoria}
            onAdicionarItem={handleAdicionarItem}
            onExcluirItem={handleExcluirItem}
          />
        ) : null}

        {activeTab === 'required-photos' ? (
          <RequiredPhotosTab
            categorias={checklist.categorias}
            editable={editable}
            uploadingItemId={uploadingItemId}
            highlightedPendingIds={highlightedPendingIds}
            onPickAndUploadPhoto={handlePickAndUploadRequiredPhoto}
          />
        ) : null}

        {activeTab === 'free-photos' ? (
          <FreePhotosTab
            fotosLivres={checklist.fotos_livres}
            editable={editable}
            uploadingFree={uploadingFree}
            deletingPhotoId={deletingPhotoId}
            onAddFreePhoto={handleAddFreePhoto}
            onUpdateDescription={handleUpdateFreePhotoDescription}
            onDeletePhoto={handleDeleteFreePhoto}
          />
        ) : null}
      </ScrollView>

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
    </KeyboardAvoidingView>
  );
}
