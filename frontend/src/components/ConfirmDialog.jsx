import { AlertTriangle, CheckCircle2, X } from "lucide-react";
import { useLanguage } from "../i18n";

export default function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  cancelLabel,
  tone = "primary",
  busy = false,
  onConfirm,
  onCancel,
}) {
  const { t } = useLanguage();
  if (!open) return null;

  const confirmCls =
    tone === "danger"
      ? "bg-red-700 text-white hover:bg-red-800"
      : "bg-[#1E4D2B] text-white hover:bg-[#163B20]";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
    >
      <div className="w-full max-w-md rounded-2xl border border-[#DCE3D5] bg-white p-6 shadow-lg">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            {tone === "danger" ? (
              <AlertTriangle className="h-6 w-6 shrink-0 text-red-600" />
            ) : (
              <CheckCircle2 className="h-6 w-6 shrink-0 text-[#1E4D2B]" />
            )}
            <h2 id="confirm-dialog-title" className="text-xl font-extrabold text-[#1F2922]">
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label={t.common.close}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#5A685D] hover:bg-[#F5EFE0]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mt-2 text-base text-[#5A685D]">{message}</p>

        <div className="mt-6 flex flex-wrap justify-end gap-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="min-h-[44px] rounded-full border border-[#DCE3D5] bg-[#F5EFE0] px-5 text-base font-bold text-[#1F2922]"
          >
            {cancelLabel || t.common.cancel}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className={`min-h-[44px] rounded-full px-6 text-base font-bold transition disabled:opacity-50 ${confirmCls}`}
          >
            {busy ? t.common.pleaseWait : confirmLabel || t.common.confirm}
          </button>
        </div>
      </div>
    </div>
  );
}
