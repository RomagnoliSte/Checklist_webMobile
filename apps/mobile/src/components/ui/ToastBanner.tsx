import { useEffect } from 'react';
import { Text, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { themeColors } from '@checklist/shared';

export interface ToastState {
  message: string;
  variant?: 'success' | 'error';
}

interface ToastBannerProps {
  toast: ToastState | null;
  onDismiss: () => void;
  durationMs?: number;
}

export function ToastBanner({ toast, onDismiss, durationMs = 3000 }: ToastBannerProps) {
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(onDismiss, durationMs);
    return () => clearTimeout(timer);
  }, [toast, onDismiss, durationMs]);

  if (!toast) return null;

  const isError = toast.variant === 'error';

  return (
    <View
      pointerEvents="none"
      className="absolute bottom-gutter-lg left-page-margin right-page-margin z-40 items-center"
    >
      <View className="w-full max-w-md rounded bg-light-inverse-surface border border-light-outline px-gutter-md py-gutter-sm flex-row items-center gap-gutter-sm">
        <MaterialIcons
          name={isError ? 'error' : 'check-circle'}
          size={18}
          color={isError ? themeColors['light-error-container'] : themeColors['light-inverse-primary']}
        />
        <Text className="flex-1 text-body-md text-light-inverse-on-surface">
          {toast.message}
        </Text>
      </View>
    </View>
  );
}

