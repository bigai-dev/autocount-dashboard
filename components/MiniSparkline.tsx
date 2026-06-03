interface Props {
  values: number[];
  width?: number;
  height?: number;
  /** Tailwind stroke class, e.g. "stroke-emerald-500". */
  stroke?: string;
  /** Tailwind fill class for the area (with low opacity). */
  fill?: string;
}

// Minimal axis-less sparkline. Renders into a small SVG that scales with its
// container width via viewBox. Zero JS, no chart lib.
export function MiniSparkline({
  values,
  width = 120,
  height = 28,
  stroke = "stroke-brand-500",
  fill = "fill-brand-100/60",
}: Props) {
  if (!values.length) return null;

  const max = Math.max(...values, 0);
  const min = Math.min(...values, 0);
  const range = max - min || 1;
  const padY = 2;

  const xFor = (i: number) => (values.length === 1 ? width / 2 : (i / (values.length - 1)) * width);
  const yFor = (v: number) => height - padY - ((v - min) / range) * (height - padY * 2);

  const linePath = values.map((v, i) => `${i === 0 ? "M" : "L"} ${xFor(i).toFixed(1)} ${yFor(v).toFixed(1)}`).join(" ");
  const areaPath = `${linePath} L ${xFor(values.length - 1).toFixed(1)} ${height} L ${xFor(0).toFixed(1)} ${height} Z`;

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-7" preserveAspectRatio="none" aria-hidden>
      <path d={areaPath} className={fill} />
      <path d={linePath} className={stroke} strokeWidth={1.5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
