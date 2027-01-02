import { AlertTriangle, RefreshCw, X } from "lucide-react";
import { useLanguage } from "../i18n";

export default function ErrorBanner({ message, onRetry, onDismiss }) {
  const { t } = useLanguage();
  if (!message) return null;
  return (
    <div
      role="alert"
      className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#F5C2BC] bg-[#FDF1F0] px-4 py-3 text-base font-medium text-[#9A2E22]"
    >
      <div className="flex items-center gap-2.5">
        <AlertTriangle className="h-5 w-5 shrink-0 text-[#E05344]" aria-hidden="true" />
        <span>{message}</span>
      </div>
      <div className="flex items-center gap-2">
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-[#B4382A] px-4 text-sm font-bold text-white hover:bg-[#932B20]"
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
            className="inline-flex min-h-[42px] min-w-[42px] items-center justify-center rounded-full text-[#B4382A] hover:bg-[#FBE2DF]"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>
    </div>
  );
}
