import { motion } from "framer-motion";
import { formatNum, translateUnit, useLanguage } from "../i18n";

export default function DemandChart({
  historicalSeries = [],
  predictedWeekly = 0,
  horizonDays = 7,
  unit = "kg",
}) {
  const { lang } = useLanguage();
  if (!historicalSeries || historicalSeries.length === 0) {
    return null;
  }
  const unitLabel = translateUnit(unit, lang);

  const horizonScaled =
    horizonDays === 3
      ? (predictedWeekly / 7) * 3
      : horizonDays === 14
      ? (predictedWeekly / 7) * 14
      : predictedWeekly;

  const points = [
    ...historicalSeries.slice(-7).map((pt) => ({
      label: pt.date.slice(5),
      val: Number(pt.qty),
      isForecast: false,
    })),
    {
      label: `+${horizonDays}d`,
      val: Number(horizonScaled.toFixed(1)),
      isForecast: true,
    },
  ];

  const maxVal = Math.max(1, ...points.map((p) => p.val)) * 1.18;
  const width = 560;
  const height = 180;
  const padL = 34;
  const padR = 14;
  const padT = 16;
  const padB = 30;
  const chartW = width - padL - padR;
  const chartH = height - padT - padB;
  const stepX = chartW / points.length;
  const barW = Math.min(34, stepX * 0.56);

  return (
    <div className="w-full overflow-x-auto">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-44 w-full min-w-[400px]"
        role="img"
        aria-label="Stock demand chart"
      >
        {[0.5, 1].map((frac) => {
          const y = padT + chartH * (1 - frac);
          const tickVal = Math.round(maxVal * frac);
          return (
            <g key={frac}>
              <line
                x1={padL}
                y1={y}
                x2={width - padR}
                y2={y}
                stroke="#0F172A"
                strokeOpacity="0.08"
                strokeDasharray="3 3"
              />
              <text
                x={padL - 6}
                y={y + 4}
                textAnchor="end"
                fontSize="10"
                fill="#64748B"
                fontWeight="600"
              >
                {formatNum(tickVal, lang)}
              </text>
            </g>
          );
        })}

        {points.map((pt, idx) => {
          const barH = Math.max(4, (pt.val / maxVal) * chartH);
          const x = padL + idx * stepX + (stepX - barW) / 2;
          const y = padT + chartH - barH;
          const baseY = padT + chartH;
          return (
            <g key={`${pt.label}-${idx}`}>
              <motion.rect
                x={x}
                width={barW}
                rx={7}
                fill={pt.isForecast ? "#DC2626" : "#B91C1C"}
                fillOpacity={pt.isForecast ? 0.92 : 0.85}
                initial={{ height: 0, y: baseY }}
                animate={{ height: barH, y }}
                transition={{
                  duration: 0.55,
                  delay: idx * 0.05,
                  ease: [0.22, 1, 0.36, 1],
                }}
              />
              <text
                x={x + barW / 2}
                y={y - 5}
                textAnchor="middle"
                fontSize="10"
                fontWeight="700"
                fill="#0F172A"
              >
                {formatNum(pt.val, lang)} {unitLabel}
              </text>
              <text
                x={x + barW / 2}
                y={height - 10}
                textAnchor="middle"
                fontSize="10"
                fontWeight="600"
                fill={pt.isForecast ? "#B91C1C" : "#64748B"}
              >
                {lang === "hi" ? formatNum(pt.label, lang) : pt.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
