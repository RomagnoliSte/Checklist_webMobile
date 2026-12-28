import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import {
  themeColors,
  type ItemPendenteFoto,
  type ItemPendenteResposta,
} from '@checklist/shared';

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
  const totalPendencias = pendentesFoto.length + pendentesResposta.length;

  return (
    <Modal
      visible={totalPendencias > 0}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View className="flex-1 justify-center bg-black/50 p-gutter-md">
        <View className="rounded-md bg-light-surface-container-lowest border border-light-error p-gutter-lg gap-gutter-md">
          <View className="flex-row items-start gap-gutter-sm">
            <View className="w-10 h-10 rounded-full bg-light-error-container items-center justify-center">
              <MaterialIcons
                name="warning"
                size={22}
                color={themeColors['light-error']}
              />
            </View>
            <View className="flex-1">
              <Text className="text-title-lg font-bold text-light-on-surface">
                Pendências para concluir
              </Text>
              <Text className="text-body-sm text-light-on-surface-variant">
                Responda todos os itens obrigatórios e envie todas as fotos obrigatórias antes de
                finalizar.
              </Text>
            </View>
          </View>

          <ScrollView className="max-h-72 gap-gutter-sm">
            {pendentesResposta.length > 0 ? (
              <View className="gap-gutter-xs mb-gutter-sm">
                <Text className="text-label-md font-semibold text-light-error">
                  Itens sem resposta ({pendentesResposta.length})
                </Text>
                <View className="rounded bg-light-surface-container-low border border-light-outline-variant">
                  {pendentesResposta.map((p, idx) => (
                    <View
                      key={`resp-${p.cod_item_categoria}`}
                      className={`px-gutter-md py-gutter-sm flex-row items-center gap-gutter-sm ${
                        idx > 0 ? 'border-t border-light-surface-container' : ''
                      }`}
                    >
                      <MaterialIcons
                        name="fact-check"
                        size={18}
                        color={themeColors['light-error']}
                      />
                      <View className="flex-1">
                        <Text className="text-label-md font-semibold text-light-on-surface">
                          {p.descricao}
                        </Text>
                        <Text className="text-body-sm text-light-on-surface-variant">
                          {p.categoria_titulo}
                        </Text>
                      </View>
                    </View>
                  ))}
                </View>
              </View>
            ) : null}

            {pendentesFoto.length > 0 ? (
              <View className="gap-gutter-xs">
                <Text className="text-label-md font-semibold text-light-error">
                  Fotos obrigatórias pendentes ({pendentesFoto.length})
                </Text>
                <View className="rounded bg-light-surface-container-low border border-light-outline-variant">
                  {pendentesFoto.map((p, idx) => (
                    <View
                      key={`foto-${p.cod_item_categoria}`}
                      className={`px-gutter-md py-gutter-sm flex-row items-center gap-gutter-sm ${
                        idx > 0 ? 'border-t border-light-surface-container' : ''
                      }`}
                    >
                      <MaterialIcons
                        name="photo-camera"
                        size={18}
                        color={themeColors['light-error']}
                      />
                      <View className="flex-1">
                        <Text className="text-label-md font-semibold text-light-on-surface">
                          {p.descricao}
                        </Text>
                        <Text className="text-body-sm text-light-on-surface-variant">
                          {p.categoria_titulo}
                        </Text>
                      </View>
                    </View>
                  ))}
                </View>
              </View>
            ) : null}
          </ScrollView>

          <View className="flex-row flex-wrap justify-end gap-gutter-sm">
            <Pressable
              accessibilityRole="button"
              onPress={onClose}
              className="rounded px-gutter-md py-gutter-sm bg-light-surface-container-lowest border border-light-outline-variant"
            >
              <Text className="text-label-lg font-semibold text-light-on-surface">
                Fechar
              </Text>
            </Pressable>

            {pendentesResposta.length > 0 ? (
              <Pressable
                accessibilityRole="button"
                onPress={onGoToInspectionItems}
                className="flex-row items-center gap-gutter-xs rounded px-gutter-md py-gutter-sm bg-light-primary active:bg-light-primary-container"
              >
                <MaterialIcons
                  name="fact-check"
                  size={18}
                  color={themeColors['light-on-primary']}
                />
                <Text className="text-label-lg font-semibold text-light-on-primary">
                  Ir para Itens
                </Text>
              </Pressable>
            ) : null}

            {pendentesFoto.length > 0 ? (
              <Pressable
                accessibilityRole="button"
                onPress={onGoToRequiredPhotos}
                className="flex-row items-center gap-gutter-xs rounded px-gutter-md py-gutter-sm bg-light-primary active:bg-light-primary-container"
              >
                <MaterialIcons
                  name="photo-camera"
                  size={18}
                  color={themeColors['light-on-primary']}
                />
                <Text className="text-label-lg font-semibold text-light-on-primary">
                  Ir para Fotos
                </Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      </View>
    </Modal>
  );
}

