import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { ToastItem } from '../types/finance';

interface ToastContainerProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

export function ToastContainer({ toasts, onDismiss }: ToastContainerProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="no-print pointer-events-none fixed bottom-20 right-4 z-50 flex flex-col gap-2 md:bottom-6 md:right-6 max-w-xs sm:max-w-sm w-[calc(100vw-2rem)]"
    >
      {toasts.map((toast) => {
        const Icon =
          toast.type === 'success'
            ? CheckCircle2
            : toast.type === 'error'
              ? AlertCircle
              : Info;
        const iconColor =
          toast.type === 'success'
            ? 'text-[var(--ger-positive)]'
            : toast.type === 'error'
              ? 'text-[var(--ger-negative)]'
              : 'text-[var(--ger-accent)]';

        return (
          <div
            key={toast.id}
            role="status"
            className="pointer-events-auto flex items-start gap-3 rounded-xl border border-[var(--ger-border-strong)] bg-[var(--ger-surface)] px-4 py-3 text-sm text-[var(--ger-ink-secondary)] shadow-xl"
          >
            <Icon className={`h-4 w-4 shrink-0 mt-0.5 ${iconColor}`} aria-hidden="true" />
            <div className="flex-1 min-w-0">
              <p className="font-medium text-[var(--ger-ink)] leading-snug">{toast.title}</p>
              {toast.message ? (
                <p className="mt-0.5 text-xs text-[var(--ger-muted)] leading-relaxed">{toast.message}</p>
              ) : null}
              {toast.onAction && toast.actionLabel ? (
                <button
                  type="button"
                  onClick={() => {
                    toast.onAction?.();
                    onDismiss(toast.id);
                  }}
                  className="mt-1.5 inline-flex items-center text-xs font-semibold text-[var(--ger-accent)] hover:text-[var(--ger-accent-hover)] transition-colors cursor-pointer"
                >
                  {toast.actionLabel}
                </button>
              ) : null}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label={`Dismiss notification: ${toast.title}`}
              className="rounded p-1 text-[var(--ger-muted)] hover:bg-[var(--ger-hover)] hover:text-[var(--ger-ink)] transition-colors"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
