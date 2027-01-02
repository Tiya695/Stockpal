import { AnimatePresence, motion } from "framer-motion";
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

  const confirmCls =
    tone === "danger"
      ? "bg-rose-600 text-white hover:bg-rose-700"
      : "bg-[#B91C1C] text-white hover:bg-[#881313]";

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-dialog-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-xs p-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 8 }}
            transition={{ type: "spring", stiffness: 360, damping: 28 }}
            className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                {tone === "danger" ? (
                  <AlertTriangle className="h-6 w-6 shrink-0 text-rose-600" />
                ) : (
                  <CheckCircle2 className="h-6 w-6 shrink-0 text-[#B91C1C]" />
                )}
                <h2 id="confirm-dialog-title" className="text-xl font-extrabold text-slate-900">
                  {title}
                </h2>
              </div>
              <button
                type="button"
                onClick={onCancel}
                aria-label={t.common.close}
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="mt-2 text-base text-slate-600">{message}</p>

            <div className="mt-6 flex flex-wrap justify-end gap-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={onCancel}
                className="min-h-[44px] rounded-full border border-slate-200 bg-slate-50 px-5 text-base font-bold text-slate-700 hover:bg-slate-100"
              >
                {cancelLabel || t.common.cancel}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={onConfirm}
                className={`min-h-[44px] rounded-full px-6 text-base font-bold shadow-sm transition disabled:opacity-50 ${confirmCls}`}
              >
                {busy ? t.common.pleaseWait : confirmLabel || t.common.confirm}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
