import { useEffect, useRef, useState } from "react";
import { motion, useSpring } from "framer-motion";

export default function EmoteBuddy({
  size = "lg",
  recording = false,
  onMouseDown,
  onMouseUp,
  onTouchStart,
  onTouchEnd,
  onClick,
  disabled = false,
  ariaLabel = "StockPal Voice Assistant",
}) {
  const containerRef = useRef(null);
  const [hovered, setHovered] = useState(false);

  // Smooth spring-driven eye tracking that follows the cursor anywhere on screen
  const eyeX = useSpring(0, { stiffness: 240, damping: 22 });
  const eyeY = useSpring(0, { stiffness: 240, damping: 22 });

  useEffect(() => {
    function handleWindowMove(e) {
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = e.clientX - cx;
      const dy = e.clientY - cy;
      const dist = Math.hypot(dx, dy) || 1;
      const maxPull = Math.min(1, dist / 260);
      const maxX = size === "sm" ? 3.5 : 6;
      const maxY = size === "sm" ? 3 : 5;
      eyeX.set((dx / dist) * maxX * maxPull);
      eyeY.set((dy / dist) * maxY * maxPull);
    }

    window.addEventListener("mousemove", handleWindowMove, { passive: true });
    return () => window.removeEventListener("mousemove", handleWindowMove);
  }, [eyeX, eyeY, size]);

  const isSmall = size === "sm";
  const boxCls = isSmall
    ? "h-11 w-11 shadow-md shadow-[#B91C1C]/25 ring-2 ring-white/90"
    : "h-28 w-28 shadow-xl shadow-[#B91C1C]/35 ring-4 ring-white";

  const Wrapper = onClick || onMouseDown ? motion.button : motion.div;
  const interactionProps =
    onClick || onMouseDown
      ? {
          type: "button",
          disabled,
          "aria-label": ariaLabel,
          onClick,
          onMouseDown,
          onMouseUp,
          onTouchStart,
          onTouchEnd,
        }
      : {};

  return (
    <Wrapper
      ref={containerRef}
      {...interactionProps}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      whileHover={{ scale: isSmall ? 1.08 : 1.06 }}
      whileTap={{ scale: 0.94 }}
      transition={{ type: "spring", stiffness: 360, damping: 22 }}
      className={`relative inline-flex shrink-0 cursor-pointer items-center justify-center overflow-hidden select-none ${boxCls}`}
      style={{
        borderRadius: "34%",
        background: recording
          ? "linear-gradient(150deg, #B91C1C 0%, #991B1B 60%, #881313 100%)"
          : "linear-gradient(150deg, #EF4444 0%, #B91C1C 52%, #7F1D1D 100%)",
      }}
    >
      <svg
        viewBox="0 0 80 80"
        className="h-full w-full"
        aria-hidden="true"
      >
        {/* Crisp top-left curved gloss arc */}
        <path
          d="M14 31 Q16 14 34 11"
          fill="none"
          stroke="rgba(255,255,255,0.28)"
          strokeWidth="4.2"
          strokeLinecap="round"
        />

        {/* Eyes & Smile group following cursor subtly */}
        <motion.g style={{ x: eyeX, y: eyeY }}>
          {hovered ? (
            <>
              {/* Happy curved arch eyes (^ ^) on hover */}
              <motion.path
                d="M21 38 Q28 29 35 38"
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="5.2"
                strokeLinecap="round"
                initial={{ opacity: 0.7, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ type: "spring", stiffness: 380, damping: 22 }}
              />
              <motion.path
                d="M45 38 Q52 29 59 38"
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="5.2"
                strokeLinecap="round"
                initial={{ opacity: 0.7, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ type: "spring", stiffness: 380, damping: 22 }}
              />
              {/* Bright curved smile mouth on hover */}
              <motion.path
                d="M33 50 Q40 58.5 47 50"
                fill="none"
                stroke="#10D898"
                strokeWidth="5"
                strokeLinecap="round"
                initial={{ opacity: 0, pathLength: 0.3 }}
                animate={{ opacity: 1, pathLength: 1 }}
                transition={{ type: "spring", stiffness: 340, damping: 20 }}
              />
            </>
          ) : (
            <>
              {/* Idle state: crisp white vertical capsule eyes tracking cursor, no mouth */}
              <motion.rect
                x="27"
                y={recording ? "32" : "30"}
                width="8"
                height={recording ? "16" : "19"}
                rx="4"
                fill="#FFFFFF"
                animate={
                  recording
                    ? { scaleY: [1, 0.75, 1] }
                    : { scaleY: 1 }
                }
                transition={
                  recording
                    ? { duration: 0.8, repeat: Infinity, ease: "easeInOut" }
                    : { duration: 0.2 }
                }
              />
              <motion.rect
                x="45"
                y={recording ? "32" : "30"}
                width="8"
                height={recording ? "16" : "19"}
                rx="4"
                fill="#FFFFFF"
                animate={
                  recording
                    ? { scaleY: [1, 0.75, 1] }
                    : { scaleY: 1 }
                }
                transition={
                  recording
                    ? { duration: 0.8, repeat: Infinity, ease: "easeInOut", delay: 0.1 }
                    : { duration: 0.2 }
                }
              />
            </>
          )}
        </motion.g>
      </svg>
    </Wrapper>
  );
}
