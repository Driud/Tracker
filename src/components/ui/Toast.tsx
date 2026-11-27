import { X } from 'lucide-react';
import { useUiStore } from '@/stores/uiStore';

export function ToastContainer() {
  const toasts = useUiStore((s) => s.toasts);
  const dismissToast = useUiStore((s) => s.dismissToast);

  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-5 right-5 z-[100] flex flex-col gap-2 max-w-[380px]"
      aria-live="polite"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className="flex items-center gap-3 px-3.5 py-2.5 rounded-[6px] bg-[var(--bg-elevated)] text-[var(--text)] text-[13.5px]"
          style={{ boxShadow: 'var(--shadow-popover)' }}
        >
          <span className="flex-1">{t.message}</span>
          {t.onUndo && (
            <button
              type="button"
              onClick={async () => {
                await t.onUndo?.();
                dismissToast(t.id);
              }}
              className="text-[var(--accent)] font-medium hover:underline cursor-pointer shrink-0"
            >
              {t.undoLabel ?? 'Undo'}
            </button>
          )}
          <button
            type="button"
            aria-label="Dismiss"
            onClick={() => dismissToast(t.id)}
            className="text-[var(--text-tertiary)] hover:text-[var(--text)] cursor-pointer shrink-0"
          >
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}
