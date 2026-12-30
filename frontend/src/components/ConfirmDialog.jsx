import { AlertTriangle, CheckCircle2, X } from "lucide-react";

export default function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  tone = "primary",
  busy = false,
  onConfirm,
  onCancel,
}) {
  if (!open) return null;

  const confirmCls =
    tone === "danger"
      ? "bg-rose-700 text-white hover:bg-rose-800"
      : "bg-[#4C1526] text-[#FBF7EF] hover:bg-[#6D1F37]";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
    >
      <div className="stockpal-shadow w-full max-w-md rounded-[22px] border border-[#4C1526]/15 bg-white p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            {tone === "danger" ? (
              <AlertTriangle className="h-6 w-6 shrink-0 text-rose-700" />
            ) : (
              <CheckCircle2 className="h-6 w-6 shrink-0 text-[#4C1526]" />
            )}
            <h2 id="confirm-dialog-title" className="text-xl font-extrabold text-[#1C0D12]">
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close confirmation dialog"
            className="flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl text-[#6B4A54] hover:bg-[#FBF7EF]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mt-2 text-base text-[#6B4A54]">{message}</p>

        <div className="mt-6 flex flex-wrap justify-end gap-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="min-h-[48px] rounded-full border border-[#4C1526]/20 bg-[#FBF7EF] px-5 text-base font-bold text-[#4C1526]"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className={`min-h-[48px] rounded-full px-6 text-base font-extrabold transition disabled:opacity-50 ${confirmCls}`}
          >
            {busy ? "Please wait..." : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
