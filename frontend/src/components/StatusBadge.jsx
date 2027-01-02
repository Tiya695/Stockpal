import { useLanguage } from "../i18n";

const STYLE_MAP = {
  critical: {
    cls: "border-rose-200 bg-rose-50 text-rose-800",
    dot: "bg-rose-500",
    pulse: true,
  },
  low_stock: {
    cls: "border-amber-200 bg-amber-50 text-amber-800",
    dot: "bg-amber-500",
    pulse: false,
  },
  healthy: {
    cls: "border-emerald-200 bg-emerald-50 text-emerald-800",
    dot: "bg-emerald-500",
    pulse: false,
  },
  overstocked: {
    cls: "border-teal-200 bg-teal-50 text-teal-800",
    dot: "bg-teal-500",
    pulse: false,
  },
  insufficient_data: {
    cls: "border-slate-200 bg-slate-100 text-slate-600",
    dot: "bg-slate-400",
    pulse: false,
  },
};

export default function StatusBadge({ status }) {
  const { t } = useLanguage();
  const cfg = STYLE_MAP[status] || STYLE_MAP.insufficient_data;
  const label = t.status?.[status] || t.status.insufficient_data;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold tracking-wide ${cfg.cls}`}
    >
      <span className="relative flex h-2 w-2" aria-hidden="true">
        {cfg.pulse && (
          <span
            className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-75 ${cfg.dot}`}
          />
        )}
        <span className={`relative inline-flex h-2 w-2 rounded-full ${cfg.dot}`} />
      </span>
      <span>{label}</span>
    </span>
  );
}
