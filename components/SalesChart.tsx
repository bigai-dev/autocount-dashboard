interface Point {
  date: string;     // YYYY-MM-DD
  value: number;
}

interface Props {
  points: Point[];
  height?: number;
  /** Approximate target number of x-axis labels. */
  xTickTarget?: number;
}

// Daily sales line chart — sky line, visible dots, RM-prefixed Y axis.
// Pure server-side SVG, zero JS.
export function SalesChart({ points, height = 280, xTickTarget = 8 }: Props) {
  if (!points.length) {
    return <div className="text-center py-12 text-sm text-slate-500">No data</div>;
  }

  const padL = 76, padR = 20, padT = 12, padB = 36;
  const w = 720;
  const h = height;
  const innerW = w - padL - padR;
  const innerH = h - padT - padB;

  const max = Math.max(0, ...points.map((p) => p.value));
  const min = Math.min(0, ...points.map((p) => p.value));
  const niceMax = niceCeiling(max);
  const niceMin = min < 0 ? -niceCeiling(-min) : 0;
  const niceRange = (niceMax - niceMin) || 1;

  const xFor = (i: number) => padL + (points.length === 1 ? innerW / 2 : (i / (points.length - 1)) * innerW);
  const yFor = (v: number) => padT + innerH - ((v - niceMin) / niceRange) * innerH;

  const linePath = points.map((p, i) => `${i === 0 ? "M" : "L"} ${xFor(i).toFixed(1)} ${yFor(p.value).toFixed(1)}`).join(" ");

  const yTickCount = 4;
  const yTicks = Array.from({ length: yTickCount + 1 }, (_, i) => niceMin + (niceRange * i) / yTickCount);

  const xLabelStep = Math.max(1, Math.ceil(points.length / xTickTarget));

  return (
    <div className="w-full overflow-x-auto">
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-auto" role="img" aria-label="Daily sales">
        {/* Y grid + labels */}
        {yTicks.map((tv, i) => {
          const y = yFor(tv);
          return (
            <g key={i}>
              <line x1={padL} y1={y} x2={padL + innerW} y2={y} className="stroke-slate-200" strokeWidth={1} />
              <text x={padL - 8} y={y + 4} textAnchor="end" className="fill-slate-500 text-[11px]">
                RM {fmtAxis(tv)}
              </text>
            </g>
          );
        })}

        {/* Line */}
        <path d={linePath} className="stroke-sky-500" strokeWidth={2} fill="none" strokeLinejoin="round" />

        {/* Dots on every point */}
        {points.map((p, i) => (
          <g key={i}>
            <circle cx={xFor(i)} cy={yFor(p.value)} r={3.5} className="fill-sky-500" />
            <circle cx={xFor(i)} cy={yFor(p.value)} r={8} fill="transparent">
              <title>{`${formatTooltipDate(p.date)} — RM ${fmt2(p.value)}`}</title>
            </circle>
          </g>
        ))}

        {/* X labels */}
        {points.map((p, i) => {
          const showFirst = i === 0;
          const showLast  = i === points.length - 1;
          const showStep  = i % xLabelStep === 0;
          if (!showFirst && !showLast && !showStep) return null;
          return (
            <g key={`x-${i}`}>
              <text x={xFor(i)} y={h - 18} textAnchor="middle" className="fill-slate-500 text-[11px]">
                {monthShort(p.date)}
              </text>
              <text x={xFor(i)} y={h - 4} textAnchor="middle" className="fill-slate-500 text-[11px]">
                {dayOfMonth(p.date)}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function niceCeiling(n: number): number {
  if (n <= 0) return 1;
  const exp = Math.floor(Math.log10(n));
  const base = Math.pow(10, exp);
  const lead = n / base;
  let nice;
  if (lead <= 1) nice = 1;
  else if (lead <= 2) nice = 2;
  else if (lead <= 5) nice = 5;
  else nice = 10;
  return nice * base;
}

function fmtAxis(n: number): string {
  // RM 80,000 / RM 1.2M / RM -2,000
  const sign = n < 0 ? "-" : "";
  const a = Math.abs(n);
  if (a >= 1_000_000) return `${sign}${(a / 1_000_000).toFixed(1)}M`;
  return `${sign}${Math.round(a).toLocaleString("en-MY")}`;
}
function fmt2(n: number): string {
  return n.toLocaleString("en-MY", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
function monthShort(ymd: string): string {
  const d = new Date(ymd);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString("en-MY", { month: "short" });
}
function dayOfMonth(ymd: string): string {
  const d = new Date(ymd);
  if (Number.isNaN(d.getTime())) return "";
  return String(d.getDate());
}
function formatTooltipDate(ymd: string): string {
  const d = new Date(ymd);
  if (Number.isNaN(d.getTime())) return ymd;
  return d.toLocaleDateString("en-MY", { day: "2-digit", month: "short", year: "numeric" });
}
