import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  Text,
  TextInput,
  View,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { themeColors, type FotoChecklist } from '@checklist/shared';
import { resolveApiMediaUrl } from '../../services/api';

interface FreePhotosTabProps {
  fotosLivres: FotoChecklist[];
  editable: boolean;
  uploadingFree: boolean;
  deletingPhotoId: number | null;
  onAddFreePhoto: (source: 'camera' | 'gallery') => Promise<void>;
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
  const [drafts, setDrafts] = useState<Record<number, string>>({});

  const promptSource = () => {
    if (!editable) return;
    Alert.alert(
      'Foto de Avaria / Detalhe',
      'Escolha como deseja adicionar a foto (com compressão automática):',
      [
        { text: 'Câmera', onPress: () => void onAddFreePhoto('camera') },
        { text: 'Galeria', onPress: () => void onAddFreePhoto('gallery') },
        { text: 'Cancelar', style: 'cancel' },
      ],
    );
  };

  return (
    <View className="gap-gutter-md">
      <View className="gap-gutter-xs">
        <Pressable
          accessibilityRole="button"
          disabled={!editable || uploadingFree}
          onPress={promptSource}
          className="w-full flex-row items-center justify-center gap-gutter-sm rounded px-gutter-md py-gutter-sm bg-light-primary active:bg-light-primary-container"
        >
          {uploadingFree ? (
            <ActivityIndicator size="small" color={themeColors['light-on-primary']} />
          ) : (
            <MaterialIcons
              name="add-a-photo"
              size={20}
              color={themeColors['light-on-primary']}
            />
          )}
          <Text className="text-label-lg font-semibold text-light-on-primary">
            {uploadingFree
              ? 'Comprimindo e enviando...'
              : '+ Adicionar Foto de Avaria/Detalhe'}
          </Text>
        </Pressable>

        <Text className="text-body-sm text-light-on-surface-variant">
          Fotos livres são opcionais e não bloqueiam a conclusão.
        </Text>
      </View>

      {fotosLivres.length === 0 ? (
        <View className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-xl items-center gap-gutter-sm">
          <MaterialIcons
            name="add-photo-alternate"
            size={36}
            color={themeColors['light-secondary']}
          />
          <Text className="text-title-md font-bold text-light-on-surface text-center">
            Nenhuma foto de avaria registrada
          </Text>
          <Text className="text-body-md text-light-on-surface-variant text-center">
            Use o botão acima para fotografar riscos, amassados ou detalhes adicionais.
          </Text>
        </View>
      ) : (
        <View className="gap-gutter-sm">
          {fotosLivres.map((foto) => {
            const noteVal = drafts[foto.cod_foto_checklist] ?? foto.descricao ?? '';
            const isDeleting = deletingPhotoId === foto.cod_foto_checklist;
            const imgUri = resolveApiMediaUrl(foto.url ?? foto.chave);

            const handleSave = async () => {
              const trimmed = noteVal.trim();
              if ((foto.descricao ?? '') === trimmed) return;
              await onUpdateDescription(foto, trimmed);
            };

            return (
              <View
                key={foto.cod_foto_checklist}
                className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-sm gap-gutter-md"
              >
                {imgUri ? (
                  <Image
                    source={{ uri: imgUri }}
                    resizeMode="cover"
                    className="w-full h-44 rounded bg-light-surface-container"
                  />
                ) : null}

                <View className="gap-gutter-xs">
                  <Text className="text-label-md font-semibold text-light-on-surface-variant">
                    Observação da avaria
                  </Text>
                  {/* Botão de exclusão alinhado diretamente com o campo de texto */}
                  <View className="flex-row items-center gap-gutter-sm">
                    <TextInput
                      editable={editable}
                      value={noteVal}
                      onChangeText={(txt) =>
                        setDrafts((prev) => ({
                          ...prev,
                          [foto.cod_foto_checklist]: txt,
                        }))
                      }
                      onBlur={() => void handleSave()}
                      returnKeyType="done"
                      placeholder="Descreva o risco, amassado ou detalhe..."
                      placeholderTextColor={themeColors['light-on-surface-variant']}
                      className="flex-1 rounded border border-light-outline-variant bg-light-surface px-gutter-sm py-gutter-sm text-body-md text-light-on-surface"
                    />

                    {editable ? (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Excluir foto de avaria"
                        disabled={isDeleting}
                        onPress={() => void onDeletePhoto(foto)}
                        className="w-10 h-10 rounded items-center justify-center active:bg-light-error-container"
                      >
                        {isDeleting ? (
                          <ActivityIndicator size="small" color={themeColors['light-error']} />
                        ) : (
                          <MaterialIcons
                            name="delete"
                            size={20}
                            color={themeColors['light-error']}
                          />
                        )}
                      </Pressable>
                    ) : null}
                  </View>
                </View>
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}

