import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import {
  themeColors,
  isChecklistEditavel,
  type ChecklistDetalhado,
  type FinalidadeChecklist,
} from '@checklist/shared';
import { SituacaoBadge } from '../ui/StatusBadge';

const FINALIDADE_LABEL: Record<FinalidadeChecklist, string> = {
  ENTRADA: 'Entrada',
  SAIDA: 'Saída',
};

interface ExecutionHeaderProps {
  checklist: ChecklistDetalhado;
  finishing: boolean;
  onBack: () => void;
  onFinish: () => void;
}

export function ExecutionHeader({
  checklist,
  finishing,
  onBack,
  onFinish,
}: ExecutionHeaderProps) {
  const editable = isChecklistEditavel(checklist.situacao);
  const clampedPct = Math.min(100, Math.max(0, checklist.progresso.percentual));

  const vinculoLabel = checklist.cod_os
    ? `OS #${checklist.cod_os}`
    : checklist.cod_orcamento
      ? `Orç. #${checklist.cod_orcamento}`
      : 'Sem vínculo OS';

  const progressText =
    checklist.progresso.total_itens > 0
      ? `${checklist.progresso.itens_respondidos}/${checklist.progresso.total_itens} itens • ${clampedPct}%`
      : `${checklist.progresso.fotos_obrigatorias_enviadas}/${checklist.progresso.total_fotos_obrigatorias} fotos • ${clampedPct}%`;

  const barColor =
    checklist.situacao === 'CONCLUIDO' || checklist.situacao === 'IMPORTADO'
      ? 'bg-status-success'
      : 'bg-status-progress';

  return (
    <View className="bg-light-surface-container-lowest border-b border-light-outline-variant px-page-margin py-gutter-sm gap-gutter-sm">
      <View className="flex-row items-center justify-between gap-gutter-sm">
        {/* Back + Vehicle Info */}
        <View className="flex-row items-center gap-gutter-sm flex-1">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Voltar para o dashboard"
            onPress={onBack}
            className="w-10 h-10 rounded items-center justify-center active:bg-light-surface-container-low"
          >
            <MaterialIcons
              name="arrow-back"
              size={22}
              color={themeColors['light-on-surface']}
            />
          </Pressable>
          <View className="flex-1">
            <Text
              numberOfLines={1}
              className="text-title-md font-bold text-light-on-surface"
            >
              {checklist.veiculo?.marca_modelo ?? `Veículo #${checklist.cod_veiculo_cliente}`} •{' '}
              <Text className="font-mono text-mono-md">{checklist.veiculo?.placa ?? ''}</Text>
            </Text>
            <Text
              numberOfLines={1}
              className="text-body-sm text-light-on-surface-variant"
            >
              Checklist de {FINALIDADE_LABEL[checklist.finalidade]} • {vinculoLabel}
            </Text>
          </View>
        </View>

        {/* Finalizar CTA or Read-only Status */}
        {editable ? (
          <Pressable
            accessibilityRole="button"
            disabled={finishing}
            onPress={onFinish}
            className="flex-row items-center justify-center gap-gutter-xs rounded px-gutter-md py-gutter-sm bg-light-primary active:bg-light-primary-container"
          >
            {finishing ? (
              <ActivityIndicator size="small" color={themeColors['light-on-primary']} />
            ) : (
              <MaterialIcons
                name="check-circle"
                size={18}
                color={themeColors['light-on-primary']}
              />
            )}
            <Text className="text-label-lg font-semibold text-light-on-primary">
              Finalizar
            </Text>
          </Pressable>
        ) : (
          <SituacaoBadge situacao={checklist.situacao} />
        )}
      </View>

      {/* Overall Progress Bar */}
      <View className="flex-row items-center gap-gutter-sm">
        <View className="flex-1 h-2 rounded-full bg-light-surface-container-high overflow-hidden">
          <View
            className={`h-full rounded-full ${barColor}`}
            style={{ width: `${clampedPct}%` }}
          />
        </View>
        <Text className="text-label-md font-semibold text-light-on-surface">
          {progressText}
        </Text>
      </View>
    </View>
  );
}

