import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { formatNum, useLanguage } from "../i18n";

const EASE = [0.22, 1, 0.36, 1];

/**
 * Observes a non-transformed wrapper element before paint so cards never flicker on reload,
 * animate smoothly upward as you scroll down, and reverse cleanly when scrolled back out.
 */
function useHalfScreenVisible(ref, reduced) {
  const [visible, setVisible] = useState(Boolean(reduced));

  useLayoutEffect(() => {
    if (reduced) {
      setVisible(true);
      return;
    }

    let rafId = 0;

    function evaluate() {
      rafId = 0;
      const el = ref.current;
      if (!el) return;

      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 900;
      const doc = document.documentElement;
      const nearPageBottom = window.scrollY + vh >= doc.scrollHeight - 80;

      const enterLine = vh * 0.92;
      const exitLine = vh * 1.02;

      setVisible((prev) => {
        if (rect.bottom <= 0) return true;
        if (nearPageBottom && rect.top < vh) return true;

        if (!prev) {
          return rect.top <= enterLine && rect.bottom >= 8;
        }
        if (rect.top > exitLine) {
          return false;
        }
        return true;
      });
    }

    function schedule() {
      if (!rafId) {
        rafId = window.requestAnimationFrame(evaluate);
      }
    }

    evaluate();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });

    let ro = null;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(schedule);
      ro.observe(document.body);
    }

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      ro?.disconnect();
    };
  }, [ref, reduced]);

  return visible;
}

export function FadeUp({ children, delay = 0, className = "" }) {
  const reduced = useReducedMotion();
  const ref = useRef(null);
  const visible = useHalfScreenVisible(ref, reduced);

  return (
    <div ref={ref} className={className}>
      <motion.div
        initial={false}
        animate={
          reduced || visible
            ? { opacity: 1, y: 0, scale: 1 }
            : { opacity: 0, y: 24, scale: 0.985 }
        }
        transition={{ duration: 0.42, delay, ease: EASE }}
      >
        {children}
      </motion.div>
    </div>
  );
}

export function ScrollItem({ children, delay = 0, className = "" }) {
  const reduced = useReducedMotion();
  const ref = useRef(null);
  const visible = useHalfScreenVisible(ref, reduced);

  return (
    <div ref={ref} className={className}>
      <motion.div
        initial={false}
        animate={
          reduced || visible
            ? { opacity: 1, y: 0, scale: 1 }
            : { opacity: 0, y: 22, scale: 0.985 }
        }
        transition={{ duration: 0.38, delay, ease: EASE }}
      >
        {children}
      </motion.div>
    </div>
  );
}

export function StaggerGrid({ children, className = "", stagger = 0.05 }) {
  const reduced = useReducedMotion();
  const ref = useRef(null);
  const visible = useHalfScreenVisible(ref, reduced);

  return (
    <div ref={ref}>
      <motion.div
        initial={false}
        animate={reduced || visible ? "visible" : "hidden"}
        variants={{
          hidden: { opacity: 0, y: 24 },
          visible: {
            opacity: 1,
            y: 0,
            transition: { staggerChildren: stagger, duration: 0.4, ease: EASE },
          },
        }}
        className={className}
      >
        {children}
      </motion.div>
    </div>
  );
}

export function StaggerItem({ children, className = "" }) {
  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y: 18, scale: 0.98 },
        visible: {
          opacity: 1,
          y: 0,
          scale: 1,
          transition: { duration: 0.42, ease: EASE },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function AnimatedNumber({ value = 0, prefix = "", suffix = "", durationMs = 650 }) {
  const { lang } = useLanguage();
  const reduced = useReducedMotion();
  const target = Number(value) || 0;
  const [display, setDisplay] = useState(reduced ? target : 0);

  useEffect(() => {
    if (reduced) {
      setDisplay(target);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const from = 0;

    function tick(now) {
      const elapsed = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - elapsed, 3);
      setDisplay(Math.round(from + (target - from) * eased));
      if (elapsed < 1) {
        raf = requestAnimationFrame(tick);
      }
    }

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, durationMs, reduced]);

  return (
    <span>
      {prefix}
      {formatNum(display, lang)}
      {suffix}
    </span>
  );
}

export function CapabilityMarquee({ items = [] }) {
  if (!items.length) return null;
  const doubled = [...items, ...items];
  const maskStyle = {
    WebkitMaskImage:
      "linear-gradient(to right, rgba(0,0,0,0) 0%, rgba(0,0,0,1) 8%, rgba(0,0,0,1) 92%, rgba(0,0,0,0) 100%)",
    maskImage:
      "linear-gradient(to right, rgba(0,0,0,0) 0%, rgba(0,0,0,1) 8%, rgba(0,0,0,1) 92%, rgba(0,0,0,0) 100%)",
  };
  return (
    <div className="relative overflow-hidden py-2" style={maskStyle}>
      <div className="stockpal-marquee-track gap-3">
        {doubled.map((item, idx) => {
          const Icon = item.icon;
          return (
            <div
              key={`${item.label}-${idx}`}
              className="inline-flex shrink-0 items-center gap-2 rounded-full border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-semibold text-[#0F172A] shadow-2xs"
            >
              {Icon && <Icon className="h-3.5 w-3.5 text-[#B91C1C]" aria-hidden="true" />}
              <span>{item.label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
