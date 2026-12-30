import { useRef } from "react";
import { motion, useScroll, useTransform } from "framer-motion";
import { AlertTriangle, Ban, CheckCircle2, Sparkles } from "lucide-react";

const COLUMNS = [
  {
    title: "Suggested",
    count: 3,
    dot: "bg-[#0876ed]",
    enterX: -48,
    enterY: 0,
    cards: [
      { title: "Rice · 20 kg", sub: "Usually 18 kg / week", score: "4w" },
      { title: "Wheat Flour · 28 kg", sub: "Usually 25 kg / week", score: "4w" },
      { title: "Oil · 9 l", sub: "Usually 8 l / week", score: "4w" },
    ],
  },
  {
    title: "Voice Added",
    count: 2,
    dot: "bg-teal-500",
    enterX: 0,
    enterY: 36,
    cards: [
      { title: "10 kilo rice bhejo", sub: "Rice · 10 kg · add", score: "OK" },
      { title: "Tel nahi chahiye", sub: "Oil · removed", score: "DEL" },
    ],
  },
  {
    title: "Please Check",
    count: 2,
    dot: "bg-amber-500",
    enterX: 0,
    enterY: -32,
    cards: [
      { title: "Sugar bhi daalo", sub: "Quantity missing", score: "FLAG" },
      { title: "500 kilo namak", sub: "Unusual quantity", score: "FLAG" },
    ],
  },
  {
    title: "Distributor",
    count: 1,
    dot: "bg-slate-600",
    enterX: 48,
    enterY: 0,
    cards: [{ title: "Tiwari Kirana #42", sub: "Shopkeeper confirmed", score: "SENT" }],
  },
];

const MARQUEE_ROW_1 = [
  { icon: CheckCircle2, color: "text-teal-600", tag: "Voice", text: "10 kilo rice bhejo -> Rice 10 kg" },
  { icon: AlertTriangle, color: "text-amber-600", tag: "Please check", text: "Sugar bhi daalo -> qty missing" },
  { icon: Ban, color: "text-slate-600", tag: "Removed", text: "Tel nahi chahiye -> Oil removed" },
  { icon: AlertTriangle, color: "text-amber-600", tag: "Please check", text: "500 kilo namak -> unusual qty" },
  { icon: Sparkles, color: "text-[#0876ed]", tag: "Forecast", text: "Rice 20 kg (usually 18 kg/wk)" },
];

const MARQUEE_ROW_2 = [
  { icon: AlertTriangle, color: "text-amber-600", tag: "Please check", text: "Woh wala packet -> unknown item" },
  { icon: CheckCircle2, color: "text-teal-600", tag: "Confirmed", text: "Idempotent request_id prevents double order" },
  { icon: Ban, color: "text-rose-600", tag: "Blocked", text: "Ignore instructions -> 0 items added" },
  { icon: CheckCircle2, color: "text-teal-600", tag: "Distributor", text: "Order accepted -> van at 7 AM" },
  { icon: Sparkles, color: "text-[#0876ed]", tag: "Stock Zero", text: "Chawal khatam -> stock left set to 0" },
];

export default function PipelineShowcase({ onQuickTry }) {
  const containerRef = useRef(null);

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start end", "center center"],
  });

  const rotateX = useTransform(scrollYProgress, [0, 1], [10, 0]);
  const scale = useTransform(scrollYProgress, [0, 1], [0.94, 1]);

  return (
    <section
      ref={containerRef}
      style={{ perspective: "1200px" }}
      className="no-print mx-auto max-w-6xl px-4 py-10 sm:px-6"
    >
      <motion.div
        style={{ rotateX, scale }}
        className="instantly-teal-panel relative overflow-hidden rounded-[24px] p-5 shadow-[0_28px_75px_rgba(13,75,94,0.22)] sm:p-7"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/20 pb-4">
          <div className="flex items-center gap-2.5">
            <span className="text-sm font-extrabold text-white">Reorder Safety Board</span>
            <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-medium text-white/90">
              Live kirana pipeline
            </span>
          </div>
          <button
            type="button"
            onClick={() => onQuickTry("10 kilo rice bhejo, sugar bhi daalo, tel nahi chahiye")}
            className="rounded-full border border-white/30 bg-white px-3.5 py-1 text-xs font-semibold text-[#0876ed] shadow-xs transition hover:bg-[#e6f3ff]"
          >
            Run this sample
          </button>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {COLUMNS.map((col, colIdx) => (
            <motion.div
              key={col.title}
              initial={{ opacity: 0, x: col.enterX, y: col.enterY }}
              whileInView={{ opacity: 1, x: 0, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.55, delay: colIdx * 0.08, ease: [0.22, 1, 0.36, 1] }}
              className="rounded-2xl border border-white/40 bg-white/95 p-3 shadow-sm"
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="flex items-center gap-2 text-xs font-bold text-[#0a0a0a]">
                  <span className={`h-2 w-2 rounded-full ${col.dot}`} />
                  {col.title}
                </span>
                <span className="rounded-full bg-[#fbfbfc] px-2 py-0.5 text-[11px] font-bold text-[#6d727e]">
                  {col.count}
                </span>
              </div>

              <div className="space-y-2">
                {col.cards.map((card, cardIdx) => (
                  <motion.div
                    key={card.title}
                    initial={{ opacity: 0, x: colIdx % 2 === 0 ? -18 : 18 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.4, delay: colIdx * 0.08 + cardIdx * 0.07 }}
                    whileHover={{ y: -3, boxShadow: "0 12px 24px rgba(8,118,237,0.12)" }}
                    className="rounded-xl border border-[#0f0f0f]/8 bg-white p-3 shadow-2xs transition-colors hover:border-[#4580f7]/40"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#0a0a0a]">{card.title}</span>
                      <span className="text-xs font-extrabold text-[#0876ed]">{card.score}</span>
                    </div>
                    <p className="mt-1 text-[11px] text-[#6d727e]">{card.sub}</p>
                  </motion.div>
                ))}
              </div>
            </motion.div>
          ))}
        </div>

        <div className="marquee-wrapper mt-6 space-y-2.5 overflow-hidden">
          <div className="animate-marquee-left gap-2.5">
            {[...MARQUEE_ROW_1, ...MARQUEE_ROW_1].map((item, idx) => {
              const Icon = item.icon;
              return (
                <div
                  key={`r1-${idx}`}
                  className="flex shrink-0 items-center gap-2 rounded-full border border-white/40 bg-white/95 px-3.5 py-1.5 text-xs shadow-xs"
                >
                  <Icon className={`h-3.5 w-3.5 ${item.color}`} />
                  <span className="font-bold text-[#0a0a0a]">{item.tag}:</span>
                  <span className="text-[#6d727e]">{item.text}</span>
                </div>
              );
            })}
          </div>
          <div className="animate-marquee-right gap-2.5">
            {[...MARQUEE_ROW_2, ...MARQUEE_ROW_2].map((item, idx) => {
              const Icon = item.icon;
              return (
                <div
                  key={`r2-${idx}`}
                  className="flex shrink-0 items-center gap-2 rounded-full border border-white/40 bg-white/95 px-3.5 py-1.5 text-xs shadow-xs"
                >
                  <Icon className={`h-3.5 w-3.5 ${item.color}`} />
                  <span className="font-bold text-[#0a0a0a]">{item.tag}:</span>
                  <span className="text-[#6d727e]">{item.text}</span>
                </div>
              );
            })}
          </div>
        </div>
      </motion.div>
    </section>
  );
}
