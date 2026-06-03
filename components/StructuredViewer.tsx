"use client";

import { fmtDate, fmtMYR } from "@/lib/format";

// Field-name heuristics for nice formatting in the read-only viewer.
const NUMERIC_FIELD = /(amount|price|qty|rate|cost|total|dr|cr|balance|tax)$/i;
const ISO_DATETIME = /^\d{4}-\d{2}-\d{2}T/;

function humanize(key: string): string {
  return key
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/^./, (c) => c.toUpperCase());
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === "object" && !Array.isArray(v);
}

function isObjectArray(v: unknown): v is Record<string, unknown>[] {
  return Array.isArray(v) && v.length > 0 && v.every(isPlainObject);
}

function formatScalar(key: string, v: unknown): string {
  if (v == null || v === "") return "—";
  if (typeof v === "boolean") return v ? "Yes" : "No";
  if (typeof v === "number") {
    if (NUMERIC_FIELD.test(key)) return fmtMYR(v);
    return String(v);
  }
  if (typeof v === "string") {
    if (ISO_DATETIME.test(v)) return fmtDate(v);
    return v;
  }
  return JSON.stringify(v);
}

function FieldGrid({ obj }: { obj: Record<string, unknown> }) {
  const entries = Object.entries(obj).filter(([, v]) => !isPlainObject(v) && !Array.isArray(v));
  if (!entries.length) return null;
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
      {entries.map(([k, v]) => (
        <div key={k} className="border-b border-slate-100 pb-1">
          <dt className="text-[11px] uppercase tracking-wide text-slate-500">{humanize(k)}</dt>
          <dd className="text-slate-800 break-words">{formatScalar(k, v)}</dd>
        </div>
      ))}
    </dl>
  );
}

function ArrayTable({ rows }: { rows: Record<string, unknown>[] }) {
  // Union of keys across rows for stable columns.
  const cols = Array.from(new Set(rows.flatMap((r) => Object.keys(r))));
  return (
    <div className="overflow-x-auto rounded border border-slate-200">
      <table className="w-full text-xs">
        <thead className="bg-slate-50">
          <tr>
            {cols.map((c) => (
              <th key={c} className="px-2 py-1.5 text-left font-medium text-slate-600 whitespace-nowrap">
                {humanize(c)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-t border-slate-100">
              {cols.map((c) => {
                const v = r[c];
                const numeric = typeof v === "number" && NUMERIC_FIELD.test(c);
                return (
                  <td key={c} className={`px-2 py-1.5 ${numeric ? "text-right num" : ""} ${isPlainObject(v) || Array.isArray(v) ? "text-slate-400" : "text-slate-700"}`}>
                    {isPlainObject(v) || Array.isArray(v) ? "{…}" : formatScalar(c, v)}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wide">{title}</h3>
      {children}
    </div>
  );
}

interface Props {
  data: unknown;
}

export function StructuredViewer({ data }: Props) {
  if (!isPlainObject(data)) {
    return (
      <pre className="text-xs font-mono bg-slate-50 p-3 rounded border border-slate-200">
        {JSON.stringify(data, null, 2)}
      </pre>
    );
  }
  const scalarEntries = Object.entries(data).filter(([, v]) => !isPlainObject(v) && !Array.isArray(v));
  const objectEntries = Object.entries(data).filter(([, v]) => isPlainObject(v));
  const arrayEntries = Object.entries(data).filter(([, v]) => Array.isArray(v) && (v as unknown[]).length > 0);

  return (
    <div className="space-y-5">
      {scalarEntries.length > 0 && (
        <Section title="Summary">
          <FieldGrid obj={Object.fromEntries(scalarEntries)} />
        </Section>
      )}
      {objectEntries.map(([k, v]) => (
        <Section key={k} title={humanize(k)}>
          <FieldGrid obj={v as Record<string, unknown>} />
        </Section>
      ))}
      {arrayEntries.map(([k, v]) => (
        <Section key={k} title={humanize(k)}>
          {isObjectArray(v) ? (
            <ArrayTable rows={v} />
          ) : (
            <ul className="text-sm text-slate-700 list-disc pl-5">
              {(v as unknown[]).map((item, i) => (
                <li key={i}>{formatScalar(k, item)}</li>
              ))}
            </ul>
          )}
        </Section>
      ))}
    </div>
  );
}
