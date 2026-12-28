import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  Share,
  Text,
  View,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import {
  themeColors,
  type ChecklistDetalhado,
  type ChecklistResumoCard,
} from '@checklist/shared';
import { mobileApiClient, PUBLIC_WEB_BASE_URL } from '../../services/api';
import { FinalidadeBadge, SituacaoBadge } from '../ui/StatusBadge';

interface ReportPreviewModalProps {
  checklist: ChecklistResumoCard | null;
  onClose: () => void;
}

export function ReportPreviewModal({ checklist, onClose }: ReportPreviewModalProps) {
  const [detalhe, setDetalhe] = useState<ChecklistDetalhado | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!checklist) {
      setDetalhe(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    mobileApiClient.checklists
      .obter(checklist.cod_checklist)
      .then((res) => {
        if (!cancelled) setDetalhe(res);
      })
      .catch(() => {
        if (!cancelled) setDetalhe(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [checklist]);

  const handleShareReport = async () => {
    if (!checklist) return;
    await Share.share({
      title: `Relatório Checklist #${checklist.cod_checklist}`,
      message: `Relatório de Vistoria — ${checklist.veiculo_modelo} (${checklist.veiculo_placa})\n${PUBLIC_WEB_BASE_URL}/checklists/${checklist.cod_checklist}`,
    });
  };

  return (
    <Modal
      visible={Boolean(checklist)}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View className="flex-1 justify-end bg-black/50">
        <View className="max-h-[88%] rounded-t-lg bg-light-surface-container-lowest border-t border-light-outline-variant p-gutter-lg gap-gutter-md">
          {checklist && (
            <>
              <View className="flex-row items-start justify-between gap-gutter-md border-b border-light-surface-container pb-gutter-md">
                <View className="flex-1 gap-gutter-xs">
                  <Text className="text-title-lg font-bold text-light-on-surface">
                    Relatório de Vistoria #{checklist.cod_checklist}
                  </Text>
                  <Text className="text-body-md text-light-on-surface-variant">
                    {checklist.veiculo_modelo} • {checklist.veiculo_placa} •{' '}
                    {checklist.cliente_nome}
                  </Text>
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Fechar relatório"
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

              <View className="flex-row flex-wrap items-center gap-gutter-sm">
                <FinalidadeBadge finalidade={checklist.finalidade} />
                <SituacaoBadge situacao={checklist.situacao} />
                {checklist.cod_os ? (
                  <Text className="font-mono text-mono-sm font-semibold text-light-on-surface-variant">
                    OS #{checklist.cod_os}
                  </Text>
                ) : null}
                {detalhe?.km_atual != null ? (
                  <Text className="font-mono text-mono-sm font-semibold text-light-on-surface-variant">
                    KM {detalhe.km_atual.toLocaleString('pt-BR')}
                  </Text>
                ) : null}
              </View>

              <ScrollView className="max-h-[420px]">
                {loading ? (
                  <View className="py-gutter-xl items-center gap-gutter-sm">
                    <ActivityIndicator color={themeColors['light-primary']} />
                    <Text className="text-body-md text-light-on-surface-variant">
                      Carregando detalhes da vistoria...
                    </Text>
                  </View>
                ) : detalhe ? (
                  <View className="gap-gutter-md pb-gutter-md">
                    {detalhe.categorias.map((cat) => (
                      <View
                        key={cat.cod_categoria_checklist}
                        className="rounded border border-light-outline-variant overflow-hidden"
                      >
                        <View className="bg-light-surface-container-low px-gutter-md py-gutter-sm border-b border-light-outline-variant">
                          <Text className="text-title-md font-bold text-light-on-surface">
                            {cat.titulo}
                          </Text>
                        </View>
                        {cat.itens.map((item, idx) => (
                          <View
                            key={item.cod_item_categoria}
                            className={`px-gutter-md py-gutter-sm flex-row items-center justify-between gap-gutter-sm ${
                              idx > 0 ? 'border-t border-light-surface-container' : ''
                            }`}
                          >
                            <Text className="flex-1 text-body-md text-light-on-surface">
                              {item.descricao}
                            </Text>
                            <Text className="text-label-md font-semibold text-light-on-surface-variant">
                              {item.tipo_resposta === 'FOTO'
                                ? `${item.fotos.length} foto(s)`
                                : (item.resposta ?? 'Pendente')}
                            </Text>
                          </View>
                        ))}
                      </View>
                    ))}
                  </View>
                ) : (
                  <Text className="text-body-md text-light-on-surface-variant py-gutter-md">
                    Não foi possível carregar os itens detalhados.
                  </Text>
                )}
              </ScrollView>

              <View className="flex-row items-center justify-end gap-gutter-sm pt-gutter-md border-t border-light-surface-container">
                <Pressable
                  accessibilityRole="button"
                  onPress={onClose}
                  className="rounded px-gutter-md py-gutter-sm bg-light-surface-container-lowest border border-light-outline-variant active:bg-light-surface-container-low"
                >
                  <Text className="text-label-lg font-semibold text-light-on-surface">
                    Fechar
                  </Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => void handleShareReport()}
                  className="flex-row items-center gap-gutter-xs rounded px-gutter-md py-gutter-sm bg-light-primary active:bg-light-primary-container"
                >
                  <MaterialIcons
                    name="share"
                    size={18}
                    color={themeColors['light-on-primary']}
                  />
                  <Text className="text-label-lg font-semibold text-light-on-primary">
                    Compartilhar Relatório
                  </Text>
                </Pressable>
              </View>
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}

