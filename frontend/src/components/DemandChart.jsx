export default function DemandChart({
  historicalSeries = [],
  predictedWeekly = 0,
  horizonDays = 7,
  unit = "kg",
}) {
  if (!historicalSeries || historicalSeries.length === 0) {
    return (
      <div className="rounded-2xl border border-[#4C1526]/10 bg-[#FBF7EF]/60 p-6 text-center text-sm font-semibold text-[#6B4A54]">
        Not enough historical points to plot a demand chart yet.
      </div>
    );
  }

  const horizonScaled =
    horizonDays === 3
      ? (predictedWeekly / 7) * 3
      : horizonDays === 14
      ? (predictedWeekly / 7) * 14
      : predictedWeekly;

  const points = [
    ...historicalSeries.slice(-10).map((pt) => ({
      label: pt.date.slice(5),
      val: Number(pt.qty),
      isForecast: false,
    })),
    {
      label: `Next ${horizonDays}d`,
      val: Number(horizonScaled.toFixed(1)),
      isForecast: true,
    },
  ];

  const maxVal = Math.max(1, ...points.map((p) => p.val)) * 1.18;
  const width = 640;
  const height = 210;
  const padL = 36;
  const padR = 16;
  const padT = 18;
  const padB = 34;
  const chartW = width - padL - padR;
  const chartH = height - padT - padB;
  const stepX = chartW / points.length;
  const barW = Math.min(34, stepX * 0.58);

  const lineCoords = points
    .map((p, idx) => {
      const cx = padL + idx * stepX + stepX / 2;
      const cy = padT + chartH - (p.val / maxVal) * chartH;
      return `${cx},${cy}`;
    })
    .join(" ");

  return (
    <div className="w-full overflow-x-auto">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-52 w-full min-w-[460px]"
        role="img"
        aria-label="Historical consumption and predicted demand chart"
      >
        {[0.25, 0.5, 0.75, 1].map((frac) => {
          const y = padT + chartH * (1 - frac);
          const tickVal = Math.round(maxVal * frac);
          return (
            <g key={frac}>
              <line
                x1={padL}
                y1={y}
                x2={width - padR}
                y2={y}
                stroke="#4C1526"
                strokeOpacity="0.1"
                strokeDasharray="3 3"
              />
              <text
                x={padL - 6}
                y={y + 4}
                textAnchor="end"
                fontSize="10"
                fill="#6B4A54"
                fontWeight="600"
              >
                {tickVal}
              </text>
            </g>
          );
        })}

        <polyline
          fill="none"
          stroke="#4C1526"
          strokeWidth="2"
          strokeOpacity="0.45"
          points={lineCoords}
        />

        {points.map((pt, idx) => {
          const barH = Math.max(4, (pt.val / maxVal) * chartH);
          const x = padL + idx * stepX + (stepX - barW) / 2;
          const y = padT + chartH - barH;
          return (
            <g key={`${pt.label}-${idx}`}>
              <rect
                x={x}
                y={y}
                width={barW}
                height={barH}
                rx={6}
                fill={pt.isForecast ? "#E8B25A" : "#4C1526"}
                fillOpacity={pt.isForecast ? 0.95 : 0.84}
              />
              <text
                x={x + barW / 2}
                y={y - 5}
                textAnchor="middle"
                fontSize="10"
                fontWeight="700"
                fill="#1C0D12"
              >
                {pt.val}
              </text>
              <text
                x={x + barW / 2}
                y={height - 10}
                textAnchor="middle"
                fontSize="10"
                fontWeight={pt.isForecast ? "800" : "600"}
                fill={pt.isForecast ? "#4C1526" : "#6B4A54"}
              >
                {pt.label}
              </text>
            </g>
          );
        })}
      </svg>
      <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-[#6B4A54]">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-[#4C1526]" /> Historical Weekly ({unit})
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-[#E8B25A]" /> Predicted Next {horizonDays} Days ({unit})
          </span>
        </div>
      </div>
    </div>
  );
}
