import { Pressable, Text, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { themeColors } from '@checklist/shared';

interface DashboardHeaderProps {
  codCicom: number;
  subtitle?: string;
  onNovoChecklist: () => void;
}

export function DashboardHeader({
  codCicom,
  subtitle = 'Inspeção & Vistoria Automotiva',
  onNovoChecklist,
}: DashboardHeaderProps) {
  const formattedCicom = String(codCicom).padStart(4, '0');

  return (
    <View className="bg-light-surface-container-lowest border-b border-light-outline-variant px-page-margin py-gutter-md gap-gutter-sm">
      <View className="flex-row items-center justify-between gap-gutter-sm">
        {/* Left: Logo + Title */}
        <View className="flex-row items-center gap-gutter-sm flex-1">
          <View className="w-10 h-10 rounded bg-light-primary items-center justify-center">
            <MaterialIcons
              name="fact-check"
              size={22}
              color={themeColors['light-on-primary']}
            />
          </View>
          <View className="flex-1">
            <Text
              numberOfLines={1}
              className="text-title-lg font-bold text-light-on-surface"
            >
              Checklist Veicular
            </Text>
            <Text
              numberOfLines={1}
              className="text-body-sm text-light-on-surface-variant"
            >
              {subtitle}
            </Text>
          </View>
        </View>

        {/* Right: Primary CTA */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Novo Checklist"
          onPress={onNovoChecklist}
          className="flex-row items-center justify-center gap-gutter-xs rounded px-gutter-md py-gutter-sm bg-light-primary active:bg-light-primary-container"
        >
          <MaterialIcons name="add" size={18} color={themeColors['light-on-primary']} />
          <Text className="text-label-lg font-semibold text-light-on-primary">
            Novo Checklist
          </Text>
        </Pressable>
      </View>

      {/* CODIGO CICOM Workshop Badge */}
      <View className="flex-row items-center">
        <View className="flex-row items-center gap-gutter-xs rounded px-gutter-sm py-gutter-xs bg-badge-neutral-bg border border-light-outline-variant">
          <MaterialIcons
            name="garage"
            size={15}
            color={themeColors['light-secondary']}
          />
          <Text className="font-mono text-mono-sm font-semibold text-on-badge-neutral-bg">
            CODIGO CICOM: {formattedCicom}
          </Text>
        </View>
      </View>
    </View>
  );
}

