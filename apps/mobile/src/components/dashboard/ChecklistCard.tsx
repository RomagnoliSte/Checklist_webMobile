import { Pressable, Text, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import {
  themeColors,
  hasVinculoOsOuOrcamento,
  type ChecklistResumoCard,
} from '@checklist/shared';
import {
  ExpirationWarningBadge,
  FinalidadeBadge,
  SituacaoBadge,
} from '../ui/StatusBadge';

interface ChecklistCardProps {
  checklist: ChecklistResumoCard;
  onContinue: (checklist: ChecklistResumoCard) => void;
  onShareLink: (checklist: ChecklistResumoCard) => void;
  onViewPdf: (checklist: ChecklistResumoCard) => void;
  sharing?: boolean;
}

function getProgressBarColor(
  checklist: ChecklistResumoCard,
  semVinculo: boolean,
): string {
  if (checklist.situacao === 'CONCLUIDO' || checklist.situacao === 'IMPORTADO') {
    return 'bg-status-success';
  }
  if (checklist.situacao === 'AGUARDANDO_CLIENTE') {
    return 'bg-status-info';
  }
  if (semVinculo) {
    return 'bg-status-warning';
  }
  return 'bg-status-progress';
}

export function ChecklistCard({
  checklist,
  onContinue,
  onShareLink,
  onViewPdf,
  sharing = false,
}: ChecklistCardProps) {
  const temVinculo = hasVinculoOsOuOrcamento(checklist);
  const isConcluido =
    checklist.situacao === 'CONCLUIDO' || checklist.situacao === 'IMPORTADO';
  const isLinkCliente = checklist.situacao === 'AGUARDANDO_CLIENTE';
  const barColor = getProgressBarColor(checklist, !temVinculo);
  const clampedPercent = Math.min(100, Math.max(0, checklist.progresso.percentual));

  const resumoItens =
    checklist.progresso.total_itens > 0
      ? `${checklist.progresso.itens_respondidos}/${checklist.progresso.total_itens} itens • ${checklist.progresso.total_fotos} fotos`
      : `${checklist.progresso.fotos_obrigatorias_enviadas}/${checklist.progresso.total_fotos_obrigatorias} fotos enviadas`;

  return (
    <View className="flex-1 justify-between gap-gutter-md rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md">
      <View className="gap-gutter-md">
        {/* Card Header */}
        <View className="flex-row items-start justify-between gap-gutter-sm">
          <View className="flex-1 gap-gutter-xs">
            <Text className="text-title-md font-bold text-light-on-surface">
              {checklist.veiculo_modelo} -{' '}
              <Text className="font-mono text-mono-md font-semibold">
                {checklist.veiculo_placa}
              </Text>
            </Text>
            <Text
              numberOfLines={1}
              className="text-body-md text-light-on-surface-variant"
            >
              {checklist.cliente_nome}
            </Text>
          </View>
          <FinalidadeBadge finalidade={checklist.finalidade} />
        </View>

        {/* Link / OS / Warning + Status */}
        <View className="flex-row flex-wrap items-center justify-between gap-gutter-sm">
          {!temVinculo && checklist.dias_para_expiracao !== null ? (
            <>
              <ExpirationWarningBadge diasRestantes={checklist.dias_para_expiracao} />
              {isLinkCliente && <SituacaoBadge situacao={checklist.situacao} />}
            </>
          ) : (
            <>
              {checklist.cod_os && checklist.cod_os > 0 ? (
                <View className="flex-row items-center gap-gutter-xs">
                  <MaterialIcons
                    name="assignment"
                    size={16}
                    color={themeColors['light-secondary']}
                  />
                  <Text className="font-mono text-mono-sm font-semibold text-light-on-surface-variant">
                    OS #{checklist.cod_os}
                  </Text>
                </View>
              ) : checklist.cod_orcamento && checklist.cod_orcamento > 0 ? (
                <View className="flex-row items-center gap-gutter-xs">
                  <MaterialIcons
                    name="request-quote"
                    size={16}
                    color={themeColors['light-secondary']}
                  />
                  <Text className="font-mono text-mono-sm font-semibold text-light-on-surface-variant">
                    Orç. #{checklist.cod_orcamento}
                  </Text>
                </View>
              ) : (
                <Text className="font-mono text-mono-sm font-semibold text-light-on-surface-variant">
                  Checklist #{checklist.cod_checklist}
                </Text>
              )}
              <SituacaoBadge situacao={checklist.situacao} />
            </>
          )}
        </View>

        {/* Progress Bar */}
        <View className="gap-gutter-xs">
          <View className="flex-row items-center justify-between gap-gutter-sm">
            <Text className="text-body-sm text-light-on-surface-variant">
              {resumoItens}
            </Text>
            <Text className="text-label-md font-semibold text-light-on-surface">
              {clampedPercent}%
            </Text>
          </View>
          <View className="w-full h-2 rounded-full bg-light-surface-container-high overflow-hidden">
            <View
              className={`h-full rounded-full ${barColor}`}
              style={{ width: `${clampedPercent}%` }}
            />
          </View>
        </View>
      </View>

      {/* Footer Actions */}
      <View className="flex-row items-center gap-gutter-sm pt-gutter-sm border-t border-light-surface-container">
        {isConcluido ? (
          <>
            <Pressable
              accessibilityRole="button"
              onPress={() => onViewPdf(checklist)}
              className="flex-1 flex-row items-center justify-center gap-gutter-xs rounded px-gutter-md py-gutter-sm bg-light-surface-container-lowest border border-light-outline-variant active:bg-light-surface-container-low"
            >
              <MaterialIcons
                name="picture-as-pdf"
                size={18}
                color={themeColors['light-primary']}
              />
              <Text className="text-label-lg font-semibold text-light-on-surface">
                Visualizar PDF
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Compartilhar Link"
              disabled={sharing}
              onPress={() => onShareLink(checklist)}
              className="items-center justify-center rounded px-gutter-sm py-gutter-sm bg-light-surface-container-lowest border border-light-outline-variant active:bg-light-surface-container-low"
            >
              <MaterialIcons
                name="share"
                size={18}
                color={themeColors['light-secondary']}
              />
            </Pressable>
          </>
        ) : isLinkCliente ? (
          <>
            <Pressable
              accessibilityRole="button"
              disabled={sharing}
              onPress={() => onShareLink(checklist)}
              className="flex-1 flex-row items-center justify-center gap-gutter-xs rounded px-gutter-md py-gutter-sm bg-light-surface-container-lowest border border-light-outline-variant active:bg-light-surface-container-low"
            >
              <MaterialIcons
                name="share"
                size={18}
                color={themeColors['light-primary']}
              />
              <Text className="text-label-lg font-semibold text-light-on-surface">
                Compartilhar Link
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => onContinue(checklist)}
              className="flex-row items-center justify-center gap-gutter-xs rounded px-gutter-md py-gutter-sm bg-light-primary active:bg-light-primary-container"
            >
              <Text className="text-label-lg font-semibold text-light-on-primary">
                Continuar
              </Text>
            </Pressable>
          </>
        ) : (
          <>
            <Pressable
              accessibilityRole="button"
              onPress={() => onContinue(checklist)}
              className="flex-1 flex-row items-center justify-center gap-gutter-xs rounded px-gutter-md py-gutter-sm bg-light-primary active:bg-light-primary-container"
            >
              <Text className="text-label-lg font-semibold text-light-on-primary">
                Continuar
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Compartilhar Link"
              disabled={sharing}
              onPress={() => onShareLink(checklist)}
              className="items-center justify-center rounded px-gutter-sm py-gutter-sm bg-light-surface-container-lowest border border-light-outline-variant active:bg-light-surface-container-low"
            >
              <MaterialIcons
                name="share"
                size={18}
                color={themeColors['light-secondary']}
              />
            </Pressable>
          </>
        )}
      </View>
    </View>
  );
}

