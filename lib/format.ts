export function fmtMYR(v: number | string | null | undefined): string {
  return "RM " + Number(v || 0).toLocaleString("en-MY", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function fmtDate(iso: string | Date | null | undefined): string {
  if (!iso) return "";
  const s = String(iso).slice(0, 10);
  const p = s.split("-");
  return p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : s;
}

export function fmtNumber(v: number | string | null | undefined): string {
  return Number(v || 0).toLocaleString("en-MY", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}
