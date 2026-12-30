import { useLanguage } from "../i18n";

const STYLE_MAP = {
  critical: {
    cls: "border-red-200 bg-red-50 text-red-800",
    dot: "bg-red-600",
  },
  low_stock: {
    cls: "border-amber-200 bg-amber-50 text-amber-900",
    dot: "bg-amber-500",
  },
  healthy: {
    cls: "border-emerald-200 bg-[#E5EFE3] text-[#1E4D2B]",
    dot: "bg-[#1E4D2B]",
  },
  overstocked: {
    cls: "border-teal-200 bg-teal-50 text-teal-900",
    dot: "bg-teal-600",
  },
  insufficient_data: {
    cls: "border-[#DCE3D5] bg-[#F5EFE0] text-[#4A584E]",
    dot: "bg-[#7A877D]",
  },
};

export default function StatusBadge({ status }) {
  const { t } = useLanguage();
  const cfg = STYLE_MAP[status] || STYLE_MAP.insufficient_data;
  const label = t.status?.[status] || t.status.insufficient_data;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-0.5 text-xs font-bold ${cfg.cls}`}
    >
      <span className={`h-2 w-2 rounded-full ${cfg.dot}`} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
