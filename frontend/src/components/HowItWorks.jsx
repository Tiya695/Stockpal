import { useRef, useState } from "react";
import { AnimatePresence, motion, useMotionValueEvent, useScroll, useTransform } from "framer-motion";
import { AlertTriangle, CheckCircle2, Mic, RefreshCw, ShieldCheck, Truck } from "lucide-react";

const STEPS = [
  {
    num: "01",
    title: "See 4-week suggested reorder with reasons",
    desc: "StockPal estimates weekly averages and remaining stock from past invoices—or shows an empty state for new shops without guessing.",
    badge: "4-week forecast",
    header: "Suggested Reorder",
  },
  {
    num: "02",
    title: "Speak changes in Hindi, Hinglish, or English",
    desc: "Add items, mark stock finished, or remove lines by voice. Every item is checked in code and unsafe inputs are marked 'Please check'.",
    badge: "Safety gate active",
    header: "Voice & Code Validation",
  },
  {
    num: "03",
    title: "Confirm once, distributor acts immediately",
    desc: "An idempotent request_id prevents duplicate orders on slow networks. Your distributor sees the order and can Accept, Query, or Deliver.",
    badge: "Zero double orders",
    header: "Distributor Sync",
  },
];

export default function HowItWorks() {
  const trackRef = useRef(null);
  const [scrollStep, setScrollStep] = useState(0);
  const [manualStep, setManualStep] = useState(null);
  const [alwaysConfirm, setAlwaysConfirm] = useState(true);

  const { scrollYProgress } = useScroll({
    target: trackRef,
    offset: ["start start", "end end"],
  });

  useMotionValueEvent(scrollYProgress, "change", (latest) => {
    setManualStep(null);
    if (latest < 0.34) setScrollStep(0);
    else if (latest < 0.68) setScrollStep(1);
    else setScrollStep(2);
  });

  const progressWidth = useTransform(scrollYProgress, [0, 1], ["0%", "100%"]);
  const active = manualStep !== null ? manualStep : scrollStep;

  return (
    <section
      ref={trackRef}
      aria-labelledby="how-it-works-heading"
      className="no-print relative mx-auto max-w-6xl px-4 py-8 sm:px-6 md:h-[220vh]"
    >
      <div className="section-aura flex flex-col justify-center py-8 md:sticky md:top-16 md:min-h-[80vh]">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.55 }}
          className="text-center"
        >
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#4580f7]/30 bg-white px-3.5 py-1 text-xs font-semibold text-[#0876ed] shadow-2xs">
            <Mic className="h-3.5 w-3.5" aria-hidden="true" />
            How it works
          </span>
          <h2
            id="how-it-works-heading"
            className="mt-3 text-3xl font-extrabold tracking-tight text-[#0a0a0a] sm:text-5xl sm:leading-[1.08]"
          >
            From voice note to{" "}
            <span className="inline-flex items-center gap-2 text-[#0876ed]">
              confirmed stock
              <RefreshCw className="inline-block h-7 w-7 text-[#0876ed] sm:h-10 sm:w-10" aria-hidden="true" />
            </span>
            <br className="hidden sm:inline" /> on rails.
          </h2>
          <div className="mx-auto mt-4 hidden h-1 w-44 overflow-hidden rounded-full bg-slate-200 md:block">
            <motion.div style={{ width: progressWidth }} className="h-full rounded-full bg-[#0876ed]" />
          </div>
        </motion.div>

        <div className="mt-8 grid items-center gap-8 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-5">
            {STEPS.map((step, idx) => {
              const isActive = idx === active;
              return (
                <button
                  key={step.num}
                  type="button"
                  onClick={() => setManualStep(idx)}
                  className={`relative w-full overflow-hidden rounded-2xl border p-4 text-left transition-all duration-300 ${
                    isActive
                      ? "border-[#4580f7]/50 bg-white shadow-[0_14px_36px_rgba(8,118,237,0.14)]"
                      : "border-transparent bg-transparent hover:border-[#0f0f0f]/10 hover:bg-white/75"
                  }`}
                >
                  <div className="flex items-start gap-3.5">
                    <span
                      className={`mt-0.5 text-lg font-extrabold tracking-tight ${
                        isActive ? "text-[#0876ed]" : "text-[#6d727e]/45"
                      }`}
                    >
                      {step.num}
                    </span>
                    <div className="flex-1">
                      <div
                        className={`text-sm font-bold sm:text-base ${
                          isActive ? "text-[#0a0a0a]" : "text-[#6d727e]"
                        }`}
                      >
                        {step.title}
                      </div>
                      <AnimatePresence initial={false}>
                        {isActive && (
                          <motion.p
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: "auto" }}
                            exit={{ opacity: 0, height: 0 }}
                            transition={{ duration: 0.25 }}
                            className="mt-1.5 overflow-hidden text-xs leading-relaxed text-[#6d727e] sm:text-sm"
                          >
                            {step.desc}
                          </motion.p>
                        )}
                      </AnimatePresence>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right interactive preview panel */}
          <div className="lg:col-span-7">
            <div className="instantly-shadow rounded-[24px] border border-[#0f0f0f]/8 bg-white p-5 sm:p-7">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div className="text-sm font-extrabold text-[#0a0a0a]">{STEPS[active].header}</div>
                <span className="rounded-full bg-[#e6f3ff] px-3 py-1 text-xs font-bold text-[#0876ed]">
                  {STEPS[active].badge}
                </span>
              </div>

              <div className="mt-5 space-y-3">
                {active === 0 && (
                  <>
                    <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-[#fbfbfc] p-4">
                      <div>
                        <div className="text-sm font-extrabold text-[#0a0a0a]">Rice</div>
                        <div className="text-xs text-[#6d727e]">You usually order 18 kg a week</div>
                      </div>
                      <span className="rounded-full bg-[#0876ed] px-3 py-1 text-xs font-bold text-white">
                        20 kg
                      </span>
                    </div>
                    <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-[#fbfbfc] p-4">
                      <div>
                        <div className="text-sm font-extrabold text-[#0a0a0a]">Wheat Flour</div>
                        <div className="text-xs text-[#6d727e]">You usually order 25 kg a week</div>
                      </div>
                      <span className="rounded-full bg-[#0876ed] px-3 py-1 text-xs font-bold text-white">
                        28 kg
                      </span>
                    </div>
                  </>
                )}

                {active === 1 && (
                  <>
                    <div className="rounded-2xl border border-teal-200 bg-teal-50/50 p-4">
                      <div className="flex items-center justify-between text-sm font-bold text-teal-950">
                        <span>&ldquo;10 kilo rice bhejo&rdquo;</span>
                        <CheckCircle2 className="h-4 w-4 text-teal-600" />
                      </div>
                      <p className="mt-1 text-xs text-teal-800">Rice · 10 kg · action: add</p>
                    </div>
                    <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4">
                      <div className="flex items-center justify-between text-sm font-bold text-amber-950">
                        <span>&ldquo;500 kilo namak&rdquo;</span>
                        <AlertTriangle className="h-4 w-4 text-amber-600" />
                      </div>
                      <p className="mt-1 text-xs text-amber-800">
                        Unusual quantity: Please check before confirming
                      </p>
                    </div>
                  </>
                )}

                {active === 2 && (
                  <>
                    <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-[#fbfbfc] p-4">
                      <div className="flex items-center gap-2.5">
                        <ShieldCheck className="h-5 w-5 text-[#0876ed]" />
                        <div>
                          <div className="text-sm font-extrabold text-[#0a0a0a]">
                            Shopkeeper Confirmation Gate
                          </div>
                          <div className="text-xs text-[#6d727e]">
                            Blocks confirm while &ldquo;Please check&rdquo; items exist
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setAlwaysConfirm((v) => !v)}
                        className={`rounded-full px-3 py-1 text-xs font-bold ${
                          alwaysConfirm ? "bg-teal-600 text-white" : "bg-slate-200 text-slate-700"
                        }`}
                      >
                        {alwaysConfirm ? "Enforced" : "Off"}
                      </button>
                    </div>
                    <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-[#fbfbfc] p-4">
                      <div className="flex items-center gap-2.5">
                        <Truck className="h-5 w-5 text-[#0876ed]" />
                        <div>
                          <div className="text-sm font-extrabold text-[#0a0a0a]">
                            Sharma Wholesale (Distributor)
                          </div>
                          <div className="text-xs text-[#6d727e]">Status: Accepted · Van at 7 AM</div>
                        </div>
                      </div>
                      <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-bold text-teal-700">
                        Live sync
                      </span>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
