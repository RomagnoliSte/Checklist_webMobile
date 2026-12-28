import { ActivityIndicator, Alert, Image, Pressable, Text, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import {
  themeColors,
  isItemFotoObrigatoria,
  type CategoriaComItens,
  type ItemComFotos,
} from '@checklist/shared';
import { resolveApiMediaUrl } from '../../services/api';

interface RequiredPhotosTabProps {
  categorias: CategoriaComItens[];
  editable: boolean;
  uploadingItemId: number | null;
  highlightedPendingIds: Set<number>;
  onPickAndUploadPhoto: (
    item: ItemComFotos,
    source: 'camera' | 'gallery',
    replaceExisting: boolean,
  ) => Promise<void>;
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

function getGuideIcon(descricao: string): keyof typeof MaterialIcons.glyphMap {
  const lower = descricao.toLowerCase();
  if (lower.includes('porta-malas') || lower.includes('estepe')) return 'luggage';
  if (lower.includes('painel') || lower.includes('odômetro') || lower.includes('odometro')) {
    return 'speed';
  }
  return 'directions-car';
}

export function RequiredPhotosTab({
  categorias,
  editable,
  uploadingItemId,
  highlightedPendingIds,
  onPickAndUploadPhoto,
}: RequiredPhotosTabProps) {
  const requiredItems = categorias.flatMap((cat) =>
    cat.itens.filter((item) => isItemFotoObrigatoria(item)),
  );

  const totalRequired = requiredItems.length;
  const capturedCount = requiredItems.filter((item) => item.fotos.length > 0).length;
  const allCaptured = totalRequired > 0 && capturedCount === totalRequired;

  const promptSource = (item: ItemComFotos, replaceExisting: boolean) => {
    if (!editable) return;
    Alert.alert(
      item.descricao,
      'Escolha como deseja capturar a foto (com compressão automática antes do envio):',
      [
        {
          text: 'Câmera',
          onPress: () => void onPickAndUploadPhoto(item, 'camera', replaceExisting),
        },
        {
          text: 'Galeria',
          onPress: () => void onPickAndUploadPhoto(item, 'gallery', replaceExisting),
        },
        { text: 'Cancelar', style: 'cancel' },
      ],
    );
  };

  return (
    <View className="gap-gutter-md">
      {/* Header Summary */}
      <View className="flex-row items-center justify-between gap-gutter-sm">
        <Text className="flex-1 text-body-md text-light-on-surface-variant">
          Capture os {totalRequired} ângulos obrigatórios para validação da vistoria.
        </Text>
        <View
          className={`rounded-full px-gutter-sm py-gutter-xs ${
            allCaptured ? 'bg-status-success-bg' : 'bg-status-progress-bg'
          }`}
        >
          <Text
            className={`text-label-md font-semibold ${
              allCaptured ? 'text-on-status-success-bg' : 'text-on-status-progress-bg'
            }`}
          >
            {capturedCount} de {totalRequired} fotos
          </Text>
        </View>
      </View>

      {totalRequired === 0 ? (
        <View className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-xl items-center">
          <Text className="text-body-md text-light-on-surface-variant text-center">
            Nenhuma foto obrigatória configurada neste modelo de checklist.
          </Text>
        </View>
      ) : (
        <View className="gap-gutter-md">
          {requiredItems.map((item) => {
            const latestPhoto = item.fotos[item.fotos.length - 1];
            const isUploading = uploadingItemId === item.cod_item_categoria;
            const isHighlighted = highlightedPendingIds.has(item.cod_item_categoria);

            if (latestPhoto) {
              const imgUri = resolveApiMediaUrl(latestPhoto.url ?? latestPhoto.chave);
              return (
                <View
                  key={item.cod_item_categoria}
                  className="rounded-md bg-status-success-bg border border-status-success p-gutter-md gap-gutter-md"
                >
                  <View className="flex-row items-start justify-between gap-gutter-sm">
                    <View className="flex-row items-center gap-gutter-sm flex-1">
                      <View className="w-8 h-8 rounded-full bg-status-success items-center justify-center">
                        <MaterialIcons
                          name="check"
                          size={18}
                          color={themeColors['on-status-success']}
                        />
                      </View>
                      <View className="flex-1">
                        <Text className="text-title-md font-bold text-on-status-success-bg">
                          {item.descricao}
                        </Text>
                        <Text className="text-body-sm text-on-status-success-bg">
                          {isUploading
                            ? 'Comprimindo e enviando...'
                            : 'Foto capturada com sucesso'}
                        </Text>
                      </View>
                    </View>

                    {editable ? (
                      <Pressable
                        accessibilityRole="button"
                        disabled={isUploading}
                        onPress={() => promptSource(item, true)}
                        className="flex-row items-center gap-gutter-xs rounded px-gutter-sm py-gutter-xs bg-light-surface-container-lowest border border-status-success active:bg-light-surface-container-low"
                      >
                        <MaterialIcons
                          name="refresh"
                          size={16}
                          color={themeColors['on-status-success-bg']}
                        />
                        <Text className="text-label-md font-semibold text-on-status-success-bg">
                          Refazer
                        </Text>
                      </Pressable>
                    ) : null}
                  </View>

                  {imgUri ? (
                    <View className="rounded overflow-hidden border border-status-success bg-light-surface-container">
                      <Image
                        source={{ uri: imgUri }}
                        resizeMode="cover"
                        style={{ width: '100%', aspectRatio: 4 / 3 }}
                      />
                    </View>
                  ) : null}
                </View>
              );
            }

            return (
              <View
                key={item.cod_item_categoria}
                className={`rounded-md bg-light-surface-container-lowest p-gutter-md gap-gutter-md ${
                  isHighlighted
                    ? 'border-2 border-light-error'
                    : 'border border-light-outline-variant'
                }`}
              >
                <View className="flex-row items-start gap-gutter-md">
                  <View className="w-14 h-14 rounded bg-light-surface-container-low border border-light-outline-variant items-center justify-center">
                    <MaterialIcons
                      name={getGuideIcon(item.descricao)}
                      size={28}
                      color={themeColors['light-primary']}
                    />
                  </View>
                  <View className="flex-1 gap-gutter-xs">
                    <View className="flex-row flex-wrap items-center gap-gutter-xs">
                      <Text className="text-title-md font-bold text-light-on-surface">
                        {item.descricao}
                      </Text>
                      {isHighlighted ? (
                        <View className="rounded px-gutter-xs py-[2px] bg-light-error-container">
                          <Text className="text-label-sm font-semibold text-light-on-error-container">
                            Obrigatória
                          </Text>
                        </View>
                      ) : null}
                    </View>
                    <Text className="text-body-md text-light-on-surface-variant">
                      {getGuideDescription(item.descricao)}
                    </Text>
                  </View>
                </View>

                <Pressable
                  accessibilityRole="button"
                  disabled={!editable || isUploading}
                  onPress={() => promptSource(item, false)}
                  className="w-full flex-row items-center justify-center gap-gutter-sm rounded px-gutter-md py-gutter-md bg-status-progress active:bg-light-primary"
                >
                  {isUploading ? (
                    <ActivityIndicator size="small" color={themeColors['on-status-progress']} />
                  ) : (
                    <MaterialIcons
                      name="photo-camera"
                      size={22}
                      color={themeColors['on-status-progress']}
                    />
                  )}
                  <Text className="text-label-lg font-semibold text-on-status-progress">
                    {isUploading ? 'Comprimindo e enviando...' : 'Tirar Foto / Enviar'}
                  </Text>
                </Pressable>
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}

