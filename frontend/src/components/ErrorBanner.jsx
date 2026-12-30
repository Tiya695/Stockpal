import { AlertTriangle, RefreshCw, X } from "lucide-react";

export default function ErrorBanner({ message, onRetry, onDismiss }) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-300 bg-rose-50 px-4 py-3 text-base font-medium text-rose-950 shadow-2xs"
    >
      <div className="flex items-center gap-2.5">
        <AlertTriangle className="h-5 w-5 shrink-0 text-rose-700" aria-hidden="true" />
        <span>{message}</span>
      </div>
      <div className="flex items-center gap-2">
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex min-h-[48px] items-center gap-1.5 rounded-xl bg-rose-700 px-3.5 text-sm font-bold text-white transition hover:bg-rose-800"
          >
            <RefreshCw className="h-4 w-4" />
            Retry
          </button>
        )}
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss error"
            className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl text-rose-700 hover:bg-rose-100"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>
    </div>
  );
}
