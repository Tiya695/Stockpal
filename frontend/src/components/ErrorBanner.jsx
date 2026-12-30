import { AlertTriangle, RefreshCw, X } from "lucide-react";
import { useLanguage } from "../i18n";

export default function ErrorBanner({ message, onRetry, onDismiss }) {
  const { t } = useLanguage();
  if (!message) return null;
  return (
    <div
      role="alert"
      className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-base font-medium text-red-900"
    >
      <div className="flex items-center gap-2.5">
        <AlertTriangle className="h-5 w-5 shrink-0 text-red-600" aria-hidden="true" />
        <span>{message}</span>
      </div>
      <div className="flex items-center gap-2">
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-red-700 px-3.5 text-sm font-bold text-white hover:bg-red-800"
          >
            <RefreshCw className="h-4 w-4" />
            {t.common.retry}
          </button>
        )}
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label={t.common.close}
            className="inline-flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl text-red-700 hover:bg-red-100"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>
    </div>
  );
}
