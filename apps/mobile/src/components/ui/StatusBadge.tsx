import { Text, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import {
  themeColors,
  type FinalidadeChecklist,
  type SituacaoChecklist,
} from '@checklist/shared';

const FINALIDADE_LABEL: Record<FinalidadeChecklist, string> = {
  ENTRADA: 'Entrada',
  SAIDA: 'Saída',
};

const SITUACAO_CONFIG: Record<
  SituacaoChecklist,
  { label: string; bgClass: string; textClass: string }
> = {
  RASCUNHO: {
    label: 'Rascunho',
    bgClass: 'bg-badge-neutral-bg',
    textClass: 'text-on-badge-neutral-bg',
  },
  EM_ANDAMENTO: {
    label: 'Em Andamento',
    bgClass: 'bg-status-progress-bg',
    textClass: 'text-on-status-progress-bg',
  },
  AGUARDANDO_CLIENTE: {
    label: 'Link Cliente',
    bgClass: 'bg-status-info-bg',
    textClass: 'text-on-status-info-bg',
  },
  CONCLUIDO: {
    label: 'Concluído',
    bgClass: 'bg-status-success-bg',
    textClass: 'text-on-status-success-bg',
  },
  IMPORTADO: {
    label: 'Importado OS',
    bgClass: 'bg-status-success-bg',
    textClass: 'text-on-status-success-bg',
  },
  CANCELADO: {
    label: 'Cancelado',
    bgClass: 'bg-light-error-container',
    textClass: 'text-light-on-error-container',
  },
};

export function FinalidadeBadge({ finalidade }: { finalidade: FinalidadeChecklist }) {
  return (
    <View className="rounded px-gutter-sm py-gutter-xs bg-badge-neutral-bg self-start">
      <Text className="text-label-md font-semibold text-on-badge-neutral-bg">
        {FINALIDADE_LABEL[finalidade]}
      </Text>
    </View>
  );
}

export function SituacaoBadge({ situacao }: { situacao: SituacaoChecklist }) {
  const cfg = SITUACAO_CONFIG[situacao];
  return (
    <View className={`rounded px-gutter-sm py-gutter-xs self-start ${cfg.bgClass}`}>
      <Text className={`text-label-md font-semibold ${cfg.textClass}`}>{cfg.label}</Text>
    </View>
  );
}

export function ExpirationWarningBadge({ diasRestantes }: { diasRestantes: number }) {
  const texto =
    diasRestantes <= 0
      ? 'Sem vínculo OS (Expira hoje)'
      : diasRestantes === 1
        ? 'Sem vínculo OS (Expira em 1 dia)'
        : `Sem vínculo OS (Expira em ${diasRestantes} dias)`;

  return (
    <View className="flex-row items-center gap-gutter-xs rounded px-gutter-sm py-gutter-xs bg-status-warning-bg self-start">
      <MaterialIcons
        name="schedule"
        size={14}
        color={themeColors['on-status-warning-bg']}
      />
      <Text className="text-label-md font-semibold text-on-status-warning-bg">
        {texto}
      </Text>
    </View>
  );
}

