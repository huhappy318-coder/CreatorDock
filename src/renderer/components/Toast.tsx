import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react'
import { L } from '@shared/i18n'
import { useApp } from '@renderer/store/useAppStore'

export function ToastContainer() {
  const { toasts, dismissToast, windowMode, config } = useApp()

  if (toasts.length === 0) return null

  return (
    <div
      className={`fixed z-[60] flex flex-col gap-2 pointer-events-none ${
        windowMode === 'companion'
          ? 'bottom-[108px] inset-x-3'
          : 'bottom-[74px] right-5 max-w-sm'
      }`}
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const Icon =
          toast.tone === 'success'
            ? CheckCircle2
            : toast.tone === 'error'
              ? AlertCircle
              : Info
        const iconColor =
          toast.tone === 'success'
            ? 'text-[var(--success)]'
            : toast.tone === 'error'
              ? 'text-[var(--danger)]'
              : 'text-[var(--accent)]'

        return (
          <div
            key={toast.id}
            data-testid="toast-item"
            className="pointer-events-auto flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] shadow-[var(--shadow-pop)] text-[13px] text-[var(--ink)]"
          >
            <Icon className={`w-4 h-4 shrink-0 ${iconColor}`} />
            <span className="flex-1 leading-snug">{toast.message}</span>
            {toast.onUndo && (
              <button
                type="button"
                onClick={() => {
                  toast.onUndo?.()
                  dismissToast(toast.id)
                }}
                className="text-xs font-medium text-[var(--accent)] hover:underline shrink-0 px-1"
              >
                {toast.undoLabel ?? L(config.language, '撤销', 'Undo')}
              </button>
            )}
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              className="p-0.5 text-[var(--ink-faint)] hover:text-[var(--ink)]"
              aria-label={L(config.language, '关闭通知', 'Dismiss')}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )
      })}
    </div>
  )
}
