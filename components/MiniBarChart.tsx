import { fmtMYR } from "@/lib/format";

interface Series {
  name: string;
  color: string; // tailwind class e.g. "fill-brand-500"
  data: number[];
}

interface Props {
  labels: string[];
  series: Series[];
  height?: number;
}

// Pure inline-SVG grouped bar chart. No client JS, no chart lib.
// Renders one bar per series per label, with a y-axis showing rough scale.
export function MiniBarChart({ labels, series, height = 160 }: Props) {
  const allValues = series.flatMap((s) => s.data);
  const max = Math.max(1, ...allValues);
  const niceMax = niceCeiling(max);

  // Layout
  const padL = 44, padR = 8, padT = 8, padB = 22;
  const w = 520;
  const h = height;
  const innerW = w - padL - padR;
  const innerH = h - padT - padB;

  const groupCount = labels.length;
  const groupW = innerW / groupCount;
  const seriesCount = series.length;
  const barW = (groupW * 0.7) / seriesCount;

  const yTicks = 4;
  const tickValues = Array.from({ length: yTicks + 1 }, (_, i) => (niceMax * i) / yTicks);

  return (
    <div className="w-full overflow-x-auto">
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-auto" role="img" aria-label="Monthly trend">
        {/* y-axis grid + labels */}
        {tickValues.map((tv, i) => {
          const y = padT + innerH - (tv / niceMax) * innerH;
          return (
            <g key={i}>
              <line x1={padL} y1={y} x2={padL + innerW} y2={y} className="stroke-slate-100" strokeWidth={1} />
              <text x={padL - 6} y={y + 3} textAnchor="end" className="fill-slate-400 text-[10px]">
                {abbreviate(tv)}
              </text>
            </g>
          );
        })}
        {/* bars */}
        {labels.map((label, gi) => {
          const groupX = padL + gi * groupW + groupW * 0.15;
          return (
            <g key={label}>
              {series.map((s, si) => {
                const v = s.data[gi] || 0;
                const barH = (v / niceMax) * innerH;
                const x = groupX + si * barW;
                const y = padT + innerH - barH;
                return (
                  <g key={s.name}>
                    <rect x={x} y={y} width={barW * 0.85} height={barH} rx={1.5} className={s.color}>
                      <title>{`${s.name} ${label}: ${fmtMYR(v)}`}</title>
                    </rect>
                  </g>
                );
              })}
              <text
                x={groupX + (seriesCount * barW) / 2}
                y={h - 6}
                textAnchor="middle"
                className="fill-slate-500 text-[10px]"
              >
                {label}
              </text>
            </g>
          );
        })}
      </svg>
      {series.length > 1 && (
        <div className="mt-1 flex gap-3 justify-end text-[11px] text-slate-600">
          {series.map((s) => (
            <div key={s.name} className="flex items-center gap-1.5">
              <span className={`inline-block w-2.5 h-2.5 rounded-sm ${s.color.replace("fill-", "bg-")}`} />
              {s.name}
            </div>
          ))}
        </div>
      )}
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

function abbreviate(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)}k`;
  return String(Math.round(n));
}
