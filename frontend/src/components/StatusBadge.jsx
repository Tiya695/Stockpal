const BADGE_MAP = {
  critical: {
    label: "Critical",
    cls: "border-rose-300 bg-rose-100 text-rose-900",
    dot: "bg-rose-600",
  },
  low_stock: {
    label: "Low stock",
    cls: "border-amber-300 bg-amber-100 text-amber-950",
    dot: "bg-amber-600",
  },
  healthy: {
    label: "Healthy",
    cls: "border-emerald-300 bg-emerald-100 text-emerald-900",
    dot: "bg-emerald-600",
  },
  overstocked: {
    label: "Overstocked",
    cls: "border-sky-300 bg-sky-100 text-sky-900",
    dot: "bg-sky-600",
  },
  insufficient_data: {
    label: "Needs history",
    cls: "border-slate-300 bg-slate-100 text-slate-800",
    dot: "bg-slate-500",
  },
};

export default function StatusBadge({ status }) {
  const cfg = BADGE_MAP[status] || BADGE_MAP.insufficient_data;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-0.5 text-xs font-extrabold uppercase tracking-wide ${cfg.cls}`}
    >
      <span className={`h-2 w-2 rounded-full ${cfg.dot}`} aria-hidden="true" />
      <span>{cfg.label}</span>
    </span>
  );
}
