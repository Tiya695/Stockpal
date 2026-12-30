import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { CheckCircle2, FileText, Search, Sparkles } from "lucide-react";

const MODE_EXAMPLES = {
  AI: "Gemini Flash JSON + Python product/qty verification",
  Basic: "Deterministic Hinglish alias & quantity fallback",
  Speech: "Sarvam / Gemini audio (30s cap) + hi-IN reply",
};

export default function FeatureBento() {
  const [scoreHigh, setScoreHigh] = useState(true);
  const [modeTab, setModeTab] = useState("AI");

  useEffect(() => {
    const id = setInterval(() => setScoreHigh((v) => !v), 3400);
    return () => clearInterval(id);
  }, []);

  const scoreValue = scoreHigh ? 94 : 68;
  const circumference = 2 * Math.PI * 34;
  const dashOffset = circumference * (1 - scoreValue / 100);

  return (
    <section id="features" className="no-print overflow-hidden mx-auto max-w-6xl px-4 py-16 sm:px-6">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.3 }}
        transition={{ duration: 0.55 }}
        className="text-center"
      >
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#0f0f0f]/10 bg-white px-3.5 py-1 text-xs font-semibold text-[#6d727e] shadow-2xs">
          <span className="h-1.5 w-1.5 rounded-full bg-[#0876ed]" />
          One app. Shopkeeper &amp; Distributor.
        </span>
        <h2 className="mt-4 text-3xl font-extrabold tracking-tight text-[#0a0a0a] sm:text-5xl sm:leading-[1.08]">
          Everything between &ldquo;chawal
          <br className="hidden sm:inline" /> khatam hai&rdquo; and{" "}
          <span className="text-[#0876ed]">&ldquo;order accepted.&rdquo;</span>
        </h2>
        <p className="mx-auto mt-3 max-w-2xl text-sm text-[#6d727e] sm:text-base">
          4-week forecast rules first, then Hindi/Hinglish voice parsing with code-level safety
          checks and distributor confirmation.
        </p>
      </motion.div>

      <div className="mt-10 grid gap-5 md:grid-cols-3">
        <motion.div
          initial={{ opacity: 0, x: -45 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.55 }}
          whileHover={{ y: -5 }}
          className="instantly-shadow rounded-3xl border border-[#0f0f0f]/8 bg-white p-5 transition-shadow hover:shadow-xl"
        >
          <div className="flex items-center gap-2 text-sm font-extrabold text-[#0a0a0a]">
            <FileText className="h-4 w-4 text-[#0876ed]" />
            <span>Safety Flag Breakdown</span>
          </div>
          <p className="mt-1 text-xs text-[#6d727e]">
            Every parsed item is verified before entering the order draft.
          </p>
          <div className="mt-4 grid grid-cols-4 gap-1.5 rounded-2xl border border-[#0f0f0f]/6 bg-[#fbfbfc] p-2.5 text-center text-[10px] font-bold">
            <div className="rounded-lg bg-teal-50 p-2 text-teal-800">Add</div>
            <div className="rounded-lg bg-amber-50 p-2 text-amber-900">Check</div>
            <div className="rounded-lg bg-rose-50 p-2 text-rose-800">Unknown</div>
            <div className="rounded-lg bg-slate-200 p-2 text-slate-700">Removed</div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: -30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.55, delay: 0.08 }}
          whileHover={{ y: -5 }}
          className="instantly-shadow rounded-3xl border border-[#0f0f0f]/8 bg-white p-5 transition-shadow hover:shadow-xl"
        >
          <div className="flex items-center gap-2 text-sm font-extrabold text-[#0a0a0a]">
            <Sparkles className="h-4 w-4 text-[#0876ed]" />
            <span>Voice &amp; Forecast Guard</span>
          </div>
          <p className="mt-1 text-xs text-[#6d727e]">
            Deterministic rules prevent hallucinations and prompt injections.
          </p>
          <div className="mt-4 flex flex-col items-center justify-center rounded-2xl border border-[#0f0f0f]/6 bg-[#fbfbfc] py-2.5">
            <div className="relative flex h-24 w-24 items-center justify-center">
              <svg className="h-24 w-24 -rotate-90" viewBox="0 0 80 80">
                <circle cx="40" cy="40" r="34" fill="none" stroke="#E2E8F0" strokeWidth="6" />
                <motion.circle
                  cx="40"
                  cy="40"
                  r="34"
                  fill="none"
                  stroke="#0876ed"
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  animate={{ strokeDashoffset: dashOffset }}
                  transition={{ duration: 0.85 }}
                />
              </svg>
              <div className="absolute text-center">
                <div className="text-xl font-extrabold text-[#0a0a0a]">{scoreValue}</div>
                <div className="text-[10px] font-semibold text-[#6d727e]">safety %</div>
              </div>
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, x: 45 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.55, delay: 0.14 }}
          whileHover={{ y: -5 }}
          className="instantly-shadow rounded-3xl border border-[#0f0f0f]/8 bg-white p-5 transition-shadow hover:shadow-xl"
        >
          <div className="flex items-center gap-2 text-sm font-extrabold text-[#0a0a0a]">
            <Search className="h-4 w-4 text-[#0876ed]" />
            <span>Graceful AI Fallback</span>
          </div>
          <p className="mt-1 text-xs text-[#6d727e]">
            Works smoothly even if the hosted speech or LLM API is unreachable.
          </p>
          <div className="mt-4 space-y-2 rounded-2xl border border-[#0f0f0f]/6 bg-[#fbfbfc] p-3 text-xs">
            <div className="flex gap-1">
              {Object.keys(MODE_EXAMPLES).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setModeTab(tab)}
                  className={`flex-1 rounded-lg py-1 text-[11px] font-bold transition ${
                    modeTab === tab ? "bg-[#0a0a0a] text-white" : "bg-white text-[#6d727e]"
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2 rounded-lg bg-white px-2.5 py-2 shadow-2xs">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-600" />
              <span className="font-semibold text-[#0a0a0a]">{MODE_EXAMPLES[modeTab]}</span>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
