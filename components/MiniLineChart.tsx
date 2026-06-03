import { fmtMYR } from "@/lib/format";

export interface LinePoint {
  x: string;        // YYYY-MM-DD or label
  y: number;
  hover?: string;   // tooltip text override
}

interface Props {
  points: LinePoint[];
  height?: number;
  /** Optional: highlight x-positions (e.g. "today"). YYYY-MM-DD format. */
  marker?: string;
  /** Show first/last/min/max labels. Default true. */
  showAnnotations?: boolean;
}

// Pure inline-SVG running-balance chart. Splits the line into green (>=0) and
// red (<0) segments so the dip into negative territory is visually obvious.
export function MiniLineChart({ points, height = 180, marker, showAnnotations = true }: Props) {
  if (!points.length) {
    return <div className="text-center py-8 text-sm text-slate-500">No data</div>;
  }

  const padL = 48, padR = 16, padT = 12, padB = 28;
  const w = 720;
  const h = height;
  const innerW = w - padL - padR;
  const innerH = h - padT - padB;

  const minY = Math.min(0, ...points.map((p) => p.y));
  const maxY = Math.max(0, ...points.map((p) => p.y));
  const range = (maxY - minY) || 1;
  const niceMin = niceFloor(minY);
  const niceMax = niceCeiling(maxY);
  const niceRange = (niceMax - niceMin) || 1;

  const xFor = (i: number) => padL + (points.length === 1 ? innerW / 2 : (i / (points.length - 1)) * innerW);
  const yFor = (v: number) => padT + innerH - ((v - niceMin) / niceRange) * innerH;
  const yZero = yFor(0);

  // Build path strings split at zero-crossings: positive area, negative area, line.
  const linePath = points.map((p, i) => `${i === 0 ? "M" : "L"} ${xFor(i)} ${yFor(p.y)}`).join(" ");
  const areaPosPath = buildAreaPath(points, xFor, yFor, yZero, "pos");
  const areaNegPath = buildAreaPath(points, xFor, yFor, yZero, "neg");

  // Annotations
  const lastPoint = points[points.length - 1];
  const minPoint = points.reduce((acc, p, i) => (p.y < acc.p.y ? { p, i } : acc), { p: points[0], i: 0 });

  const yTicks = 4;
  const tickValues = Array.from({ length: yTicks + 1 }, (_, i) => niceMin + (niceRange * i) / yTicks);

  // X ticks every Nth point (~6 labels)
  const labelStep = Math.max(1, Math.ceil(points.length / 6));

  const markerIdx = marker ? points.findIndex((p) => p.x === marker) : -1;

  return (
    <div className="w-full overflow-x-auto">
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-auto" role="img" aria-label="Cash flow projection">
        {/* y grid + labels */}
        {tickValues.map((tv, i) => {
          const y = yFor(tv);
          return (
            <g key={i}>
              <line x1={padL} y1={y} x2={padL + innerW} y2={y} className={tv === 0 ? "stroke-slate-300" : "stroke-slate-100"} strokeWidth={1} strokeDasharray={tv === 0 ? "none" : "2 2"} />
              <text x={padL - 6} y={y + 3} textAnchor="end" className="fill-slate-400 text-[10px]">
                {abbreviate(tv)}
              </text>
            </g>
          );
        })}

        {/* Today marker */}
        {markerIdx >= 0 && (
          <g>
            <line x1={xFor(markerIdx)} y1={padT} x2={xFor(markerIdx)} y2={padT + innerH} className="stroke-slate-300" strokeDasharray="3 3" />
            <text x={xFor(markerIdx)} y={padT - 2} textAnchor="middle" className="fill-slate-500 text-[10px]">
              today
            </text>
          </g>
        )}

        {/* Area fills (split at zero) */}
        {areaPosPath && <path d={areaPosPath} className="fill-emerald-100" />}
        {areaNegPath && <path d={areaNegPath} className="fill-rose-100" />}

        {/* The line itself */}
        <path d={linePath} className="stroke-emerald-600" strokeWidth={2} fill="none" />

        {/* Negative segment of the line shown rose-coloured by overlaying clipped */}
        {minY < 0 && (
          <path d={linePath} className="stroke-rose-600" strokeWidth={2} fill="none" clipPath="url(#below-zero)" />
        )}
        <defs>
          <clipPath id="below-zero">
            <rect x={padL} y={yZero} width={innerW} height={Math.max(0, padT + innerH - yZero)} />
          </clipPath>
        </defs>

        {/* x labels */}
        {points.map((p, i) =>
          i % labelStep === 0 || i === points.length - 1 ? (
            <text key={i} x={xFor(i)} y={h - 8} textAnchor="middle" className="fill-slate-500 text-[10px]">
              {shortDate(p.x)}
            </text>
          ) : null
        )}

        {/* Annotations */}
        {showAnnotations && minY < 0 && (
          <g>
            <circle cx={xFor(minPoint.i)} cy={yFor(minPoint.p.y)} r={3} className="fill-rose-600" />
            <text
              x={xFor(minPoint.i)}
              y={yFor(minPoint.p.y) + 14}
              textAnchor="middle"
              className="fill-rose-700 text-[10px] font-medium"
            >
              low: {fmtMYR(minPoint.p.y)}
            </text>
          </g>
        )}
        {showAnnotations && (
          <g>
            <circle cx={xFor(points.length - 1)} cy={yFor(lastPoint.y)} r={3} className={lastPoint.y >= 0 ? "fill-emerald-600" : "fill-rose-600"} />
            <text
              x={xFor(points.length - 1) - 4}
              y={yFor(lastPoint.y) - 6}
              textAnchor="end"
              className={`text-[10px] font-medium ${lastPoint.y >= 0 ? "fill-emerald-700" : "fill-rose-700"}`}
            >
              {fmtMYR(lastPoint.y)}
            </text>
          </g>
        )}

        {/* Hover dots (transparent overlay with <title>) */}
        {points.map((p, i) => (
          <circle key={i} cx={xFor(i)} cy={yFor(p.y)} r={6} fill="transparent">
            <title>{p.hover || `${p.x}: ${fmtMYR(p.y)}`}</title>
          </circle>
        ))}
      </svg>
    </div>
  );
}

function buildAreaPath(
  points: LinePoint[],
  xFor: (i: number) => number,
  yFor: (v: number) => number,
  yZero: number,
  side: "pos" | "neg"
): string {
  // Construct closed polygons of the line above (or below) zero.
  const sign = side === "pos" ? 1 : -1;
  const segs: string[] = [];
  let inSeg = false;
  let startI = 0;
  for (let i = 0; i < points.length; i++) {
    const include = sign * points[i].y >= 0;
    if (include && !inSeg) { startI = i; inSeg = true; }
    if ((!include && inSeg) || (i === points.length - 1 && inSeg)) {
      const endI = include ? i : i - 1;
      if (endI >= startI) {
        const path: string[] = [];
        path.push(`M ${xFor(startI)} ${yZero}`);
        for (let j = startI; j <= endI; j++) {
          path.push(`L ${xFor(j)} ${yFor(points[j].y)}`);
        }
        path.push(`L ${xFor(endI)} ${yZero}`);
        path.push("Z");
        segs.push(path.join(" "));
      }
      inSeg = false;
    }
  }
  return segs.join(" ");
}

function niceCeiling(n: number): number {
  if (n <= 0) return 0;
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
function niceFloor(n: number): number {
  if (n >= 0) return 0;
  return -niceCeiling(-n);
}
function abbreviate(n: number): string {
  const a = Math.abs(n);
  const sign = n < 0 ? "-" : "";
  if (a >= 1_000_000) return `${sign}${(a / 1_000_000).toFixed(1)}M`;
  if (a >= 1_000) return `${sign}${(a / 1_000).toFixed(0)}k`;
  return `${sign}${Math.round(a)}`;
}
function shortDate(s: string): string {
  // YYYY-MM-DD → "DD MMM"
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return s;
  return `${d.getDate()} ${d.toLocaleString("en-MY", { month: "short" })}`;
}
