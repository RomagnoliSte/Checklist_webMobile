import { Linking, Modal, Pressable, Share, Text, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { themeColors } from '@checklist/shared';
import { PUBLIC_WEB_BASE_URL } from '../../services/api';

export interface LinkGeradoInfo {
  codChecklist: number;
  veiculoModelo: string;
  veiculoPlaca: string;
  clienteNome: string;
  clienteTelefone?: string | null;
  urlRelativa: string;
  expiraAcessoEm: string | null;
}

interface LinkGeradoModalProps {
  info: LinkGeradoInfo | null;
  onClose: () => void;
}

function formatExpiration(iso: string | null): string {
  if (!iso) return '72 horas';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '72 horas';
  return dt.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function LinkGeradoModal({ info, onClose }: LinkGeradoModalProps) {
  if (!info) return null;

  const fullUrl = `${PUBLIC_WEB_BASE_URL}${info.urlRelativa}`;
  const digitsPhone = (info.clienteTelefone ?? '').replace(/\D/g, '');
  const message = `Olá ${info.clienteNome}! Para agilizar o atendimento do seu ${info.veiculoModelo} (${info.veiculoPlaca}), envie as fotos pelo link seguro (sem login):\n${fullUrl}`;

  const handleNativeShare = async () => {
    await Share.share({
      title: `Envio de fotos — ${info.veiculoModelo} (${info.veiculoPlaca})`,
      message,
      url: fullUrl,
    });
  };

  const handleOpenWhatsApp = async () => {
    const encoded = encodeURIComponent(message);
    const url = digitsPhone
      ? `https://wa.me/55${digitsPhone}?text=${encoded}`
      : `https://wa.me/?text=${encoded}`;
    await Linking.openURL(url);
  };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View className="flex-1 justify-end bg-black/50">
        <View className="rounded-t-lg bg-light-surface-container-lowest border-t border-light-outline-variant p-gutter-lg gap-gutter-md">
          <View className="flex-row items-start justify-between gap-gutter-sm">
            <View className="flex-row items-center gap-gutter-sm flex-1">
              <View className="w-10 h-10 rounded-full bg-status-success-bg items-center justify-center">
                <MaterialIcons
                  name="check-circle"
                  size={22}
                  color={themeColors['status-success']}
                />
              </View>
              <View className="flex-1">
                <Text className="text-title-lg font-bold text-light-on-surface">
                  Link gerado para o cliente
                </Text>
                <Text className="text-body-sm text-light-on-surface-variant">
                  Situação: Aguardando Cliente
                </Text>
              </View>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Fechar"
              onPress={onClose}
              className="w-9 h-9 rounded items-center justify-center active:bg-light-surface-container-low"
            >
              <MaterialIcons
                name="close"
                size={22}
                color={themeColors['light-on-surface-variant']}
              />
            </Pressable>
          </View>

          <View className="rounded bg-light-surface-container-low border border-light-outline-variant p-gutter-md gap-gutter-xs">
            <Text className="text-title-md font-bold text-light-on-surface">
              {info.veiculoModelo} •{' '}
              <Text className="font-mono text-mono-md">{info.veiculoPlaca}</Text>
            </Text>
            <Text className="text-body-sm text-light-on-surface-variant">
              Cliente: {info.clienteNome} • Válido até {formatExpiration(info.expiraAcessoEm)}
            </Text>
          </View>

          <View className="rounded border border-light-outline-variant bg-light-surface p-gutter-sm">
            <Text
              selectable
              numberOfLines={2}
              className="font-mono text-mono-sm text-light-on-surface"
            >
              {fullUrl}
            </Text>
          </View>

          <View className="gap-gutter-sm pt-gutter-xs border-t border-light-surface-container">
            <Pressable
              accessibilityRole="button"
              onPress={() => void handleOpenWhatsApp()}
              className="flex-row items-center justify-center gap-gutter-xs rounded px-gutter-md py-gutter-md bg-status-success active:opacity-90"
            >
              <MaterialIcons name="send" size={18} color={themeColors['on-status-success']} />
              <Text className="text-label-lg font-semibold text-on-status-success">
                Enviar no WhatsApp
              </Text>
            </Pressable>

            <View className="flex-row gap-gutter-sm">
              <Pressable
                accessibilityRole="button"
                onPress={() => void handleNativeShare()}
                className="flex-1 flex-row items-center justify-center gap-gutter-xs rounded px-gutter-md py-gutter-sm bg-light-primary active:bg-light-primary-container"
              >
                <MaterialIcons name="share" size={18} color={themeColors['light-on-primary']} />
                <Text className="text-label-lg font-semibold text-light-on-primary">
                  Compartilhar Link
                </Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                onPress={onClose}
                className="rounded px-gutter-md py-gutter-sm bg-light-surface-container-low border border-light-outline-variant active:bg-light-surface-container"
              >
                <Text className="text-label-lg font-semibold text-light-on-surface">
                  Dashboard
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

