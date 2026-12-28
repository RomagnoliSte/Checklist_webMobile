import { useEffect } from 'react';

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
    const timer = window.setTimeout(onDismiss, durationMs);
    return () => window.clearTimeout(timer);
  }, [toast, onDismiss, durationMs]);

  if (!toast) return null;

  const isError = toast.variant === 'error';

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-gutter-lg right-gutter-lg z-40 max-w-md rounded bg-light-inverse-surface text-light-inverse-on-surface px-gutter-md py-gutter-sm flex items-center gap-gutter-sm border border-light-outline shadow-sm"
    >
      <span
        className={`material-symbols-outlined text-[18px] shrink-0 ${
          isError ? 'text-light-error-container' : 'text-light-inverse-primary'
        }`}
        aria-hidden="true"
      >
        {isError ? 'error' : 'check_circle'}
      </span>
      <span className="font-body text-body-md">{toast.message}</span>
    </div>
  );
}

