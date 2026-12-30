import { motion } from "framer-motion";

const PAIN_CARDS = [
  {
    num: "01",
    enterX: -60,
    enterY: 16,
    title: "Fast-moving stockouts go unnoticed",
    desc: "Kirana owners reorder from memory after rush hours and forget staples until shelves are empty.",
    rows: [
      { label: "Rice (usually 18 kg/wk)", tag: "Suggested", cls: "text-blue-700 bg-blue-50" },
      { label: "Chawal khatam ho raha hai", tag: "Stock 0", cls: "text-amber-800 bg-amber-50" },
    ],
    foot: "4-week forecast explains every suggested quantity in plain words.",
  },
  {
    num: "02",
    enterX: 0,
    enterY: 50,
    title: "Voice notes get misread or guessed",
    desc: "'Sugar bhi daalo' or '500 kilo namak' can trigger costly wrong deliveries if an AI blindly guesses.",
    rows: [
      { label: "Sugar bhi daalo", tag: "Please check", cls: "text-amber-800 bg-amber-50" },
      { label: "Woh wala packet bhejo", tag: "Unknown", cls: "text-rose-700 bg-rose-50" },
    ],
    foot: "Python validation flags missing, unknown, or unusual quantities.",
  },
  {
    num: "03",
    enterX: 60,
    enterY: 16,
    title: "Double taps & distributor confusion",
    desc: "Slow mobile networks cause duplicate WhatsApp messages and unconfirmed quantity changes.",
    rows: [
      { label: "Idempotent request_id", tag: "1 Order", cls: "text-teal-700 bg-teal-50" },
      { label: "Distributor Accept / Query", tag: "Tracked", cls: "text-slate-700 bg-slate-100" },
    ],
    foot: "Nothing becomes an order until the shopkeeper taps Confirm.",
  },
];

export default function PainPoints() {
  return (
    <section className="no-print overflow-hidden mx-auto max-w-6xl px-4 py-16 sm:px-6">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.3 }}
        transition={{ duration: 0.55 }}
        className="text-center"
      >
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#0f0f0f]/10 bg-white px-3.5 py-1 text-xs font-semibold text-[#6d727e] shadow-2xs">
          <span className="h-1.5 w-1.5 rounded-full bg-[#0876ed]" />
          Built for Indian kirana shops
        </span>
        <h2 className="mt-4 text-3xl font-extrabold tracking-tight text-[#0a0a0a] sm:text-5xl sm:leading-[1.1]">
          <span className="text-[#6d727e]/65">Running a shop is hard</span>
          <br />
          enough. Reordering shouldn&rsquo;t be.
        </h2>
      </motion.div>

      <div className="mt-10 grid gap-5 md:grid-cols-3">
        {PAIN_CARDS.map((card, idx) => (
          <motion.div
            key={card.num}
            initial={{ opacity: 0, x: card.enterX, y: card.enterY }}
            whileInView={{ opacity: 1, x: 0, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.6, delay: idx * 0.1, ease: [0.22, 1, 0.36, 1] }}
            whileHover={{ y: -6, boxShadow: "0 20px 44px rgba(8,118,237,0.12)" }}
            className="instantly-shadow group rounded-3xl border border-[#0f0f0f]/8 bg-white p-6 transition-colors hover:border-[#4580f7]/45"
          >
            <div className="text-xs font-extrabold tracking-wider text-[#6d727e]/50 transition-colors group-hover:text-[#0876ed]">
              {card.num}
            </div>
            <h3 className="mt-2 text-lg font-extrabold text-[#0a0a0a]">{card.title}</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-[#6d727e]">{card.desc}</p>

            <div className="mt-5 space-y-2 rounded-2xl border border-[#0f0f0f]/6 bg-[#fbfbfc] p-3">
              {card.rows.map((r) => (
                <div
                  key={r.label}
                  className="flex items-center justify-between rounded-xl bg-white px-3 py-2 text-xs shadow-2xs"
                >
                  <span className="font-semibold text-[#0a0a0a]">{r.label}</span>
                  <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${r.cls}`}>
                    {r.tag}
                  </span>
                </div>
              ))}
            </div>

            <p className="mt-4 text-xs font-semibold text-[#6d727e]">{card.foot}</p>
          </motion.div>
        ))}
      </div>
    </section>
  );
}
