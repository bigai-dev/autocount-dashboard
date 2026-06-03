import type { Invoice, InvoiceMaster } from "@/lib/invoice";

export interface PurchaseInvoiceMaster {
  docNo?: string;
  docDate?: string;
  dueDate?: string;
  creditorCode?: string;
  creditorName?: string;
  total?: number;
  finalTotal?: number;
  paymentAmt?: number;
  cancelled?: boolean;
}

export interface PurchaseInvoice {
  master?: PurchaseInvoiceMaster;
  [k: string]: unknown;
}

export interface AP {
  total: number;
  paid: number;
  outstanding: number;
  overdue: number;
}

/** AP mirror of computeAR — totals and overdue against credit terms. */
export function computeAP(pis: PurchaseInvoice[]): AP {
  const today = new Date().toISOString().slice(0, 10);
  let total = 0, paid = 0, outstanding = 0, overdue = 0;
  for (const pi of pis) {
    const m = (pi.master || pi) as PurchaseInvoiceMaster;
    if (m.cancelled) continue;
    const t = Number(m.total || m.finalTotal || 0);
    const p = Number(m.paymentAmt || 0);
    const out = Math.max(0, t - p);
    total += t; paid += p; outstanding += out;
    if (out > 0.005 && m.dueDate && String(m.dueDate).slice(0, 10) < today) {
      overdue += out;
    }
  }
  return { total, paid, outstanding, overdue };
}

/** Top N debtors by outstanding amount, descending. */
export function topDebtorsByOutstanding(invoices: Invoice[], limit = 5) {
  const map = new Map<string, { code: string; name: string; outstanding: number; count: number }>();
  for (const inv of invoices) {
    const m = (inv.master || inv) as InvoiceMaster;
    if (m.cancelled) continue;
    const t = Number(m.total || m.finalTotal || 0);
    const p = Number(m.paymentAmt || 0);
    const out = Math.max(0, t - p);
    if (out <= 0.005) continue;
    const code = m.debtorCode || "—";
    const name = m.debtorName || code;
    const cur = map.get(code) || { code, name, outstanding: 0, count: 0 };
    cur.outstanding += out;
    cur.count += 1;
    map.set(code, cur);
  }
  return Array.from(map.values())
    .sort((a, b) => b.outstanding - a.outstanding)
    .slice(0, limit);
}

/** Net revenue (invoices − credit notes) per YYYY-MM for the last `monthsBack`
 *  months. Returns oldest-first. Pass an empty array for `creditNotes` to get
 *  gross. */
export function revenueByMonth(invoices: Invoice[], creditNotes: CreditNoteRow[] = [], monthsBack = 6) {
  const buckets = lastNMonths(monthsBack);
  for (const inv of invoices) {
    const m = (inv.master || inv) as InvoiceMaster;
    if (m.cancelled) continue;
    const date = String(m.docDate || "").slice(0, 7); // YYYY-MM
    const slot = buckets.find((b) => b.key === date);
    if (slot) slot.value += Number(m.total || m.finalTotal || 0);
  }
  for (const cn of creditNotes) {
    const m = cn.master || {};
    if (m.cancelled) continue;
    const date = String(m.docDate || "").slice(0, 7);
    const slot = buckets.find((b) => b.key === date);
    if (slot) slot.value -= Number(m.total || m.finalTotal || 0);
  }
  return buckets;
}

/** Same shape but for purchase invoices (expense side). */
export function expenseByMonth(pis: PurchaseInvoice[], monthsBack = 6) {
  const buckets = lastNMonths(monthsBack);
  for (const pi of pis) {
    const m = (pi.master || pi) as PurchaseInvoiceMaster;
    if (m.cancelled) continue;
    const date = String(m.docDate || "").slice(0, 7);
    const slot = buckets.find((b) => b.key === date);
    if (slot) slot.value += Number(m.total || m.finalTotal || 0);
  }
  return buckets;
}

interface CreditNoteRow {
  master?: { docDate?: string; total?: number; finalTotal?: number; cancelled?: boolean };
}

/** Per-day NET sales totals over the last `days` days, oldest-first.
 *  Net sales = invoice totals minus credit note totals on the same day.
 *  This matches AutoCount Cloud's own Sales metric. */
export function dailySales(
  invoices: Invoice[],
  creditNotes: CreditNoteRow[],
  days: number,
): { date: string; value: number }[] {
  const today = startOfDay(new Date());
  const out: { date: string; value: number }[] = [];
  for (let i = days - 1; i >= 0; i--) {
    out.push({ date: ymd(addDays(today, -i)), value: 0 });
  }
  const idx = new Map(out.map((p, i) => [p.date, i]));
  for (const inv of invoices) {
    const m = (inv.master || inv) as InvoiceMaster;
    if (m.cancelled) continue;
    const d = String(m.docDate || "").slice(0, 10);
    const i = idx.get(d);
    if (i == null) continue;
    out[i].value += Number(m.total || m.finalTotal || 0);
  }
  for (const cn of creditNotes) {
    const m = cn.master || {};
    if (m.cancelled) continue;
    const d = String(m.docDate || "").slice(0, 10);
    const i = idx.get(d);
    if (i == null) continue;
    out[i].value -= Number(m.total || m.finalTotal || 0);
  }
  return out;
}

/** Top N creditors by amount owed, descending. */
export function topCreditorsByOwed(pis: PurchaseInvoice[], limit = 5) {
  const map = new Map<string, { code: string; name: string; outstanding: number; count: number }>();
  for (const pi of pis) {
    const m = (pi.master || pi) as PurchaseInvoiceMaster;
    if (m.cancelled) continue;
    const t = Number(m.total || m.finalTotal || 0);
    const p = Number(m.paymentAmt || 0);
    const out = Math.max(0, t - p);
    if (out <= 0.005) continue;
    const code = m.creditorCode || "—";
    const name = m.creditorName || code;
    const cur = map.get(code) || { code, name, outstanding: 0, count: 0 };
    cur.outstanding += out;
    cur.count += 1;
    map.set(code, cur);
  }
  return Array.from(map.values())
    .sort((a, b) => b.outstanding - a.outstanding)
    .slice(0, limit);
}

/** Per-week issuance amounts for a sparkline. Returns oldest→newest values. */
export function weeklyInvoiceAmounts(invoices: Invoice[], weeks = 12): number[] {
  return weeklyTotalsFromMasters(invoices.map((i) => i.master || i) as InvoiceMaster[], weeks);
}
export function weeklyPurchaseAmounts(pis: PurchaseInvoice[], weeks = 12): number[] {
  return weeklyTotalsFromMasters(pis.map((i) => i.master || i) as PurchaseInvoiceMaster[], weeks);
}

/** Running outstanding balance reconstructed week-by-week: at each week-end,
 *  outstanding = sum over invoices issued by then of (total − paymentApplied).
 *  Approximation: we assume m.paymentAmt represents payments received
 *  cumulatively up to today and apply it linearly between docDate and today
 *  for trend purposes. Fine for a sparkline. */
export function weeklyOutstanding(invoices: Invoice[], weeks = 12): number[] {
  const today = startOfDay(new Date());
  const points: number[] = [];
  for (let i = weeks - 1; i >= 0; i--) {
    const weekEnd = addDays(today, -i * 7);
    const weekEndYmd = ymd(weekEnd);
    let outstanding = 0;
    for (const inv of invoices) {
      const m = (inv.master || inv) as InvoiceMaster;
      if (m.cancelled) continue;
      const docDate = String(m.docDate || "").slice(0, 10);
      if (!docDate || docDate > weekEndYmd) continue;
      const total = Number(m.total || m.finalTotal || 0);
      const paid = Number(m.paymentAmt || 0);
      // Linear approximation: scale paid by (week end − docDate) / (today − docDate)
      const totalSpan = Math.max(1, daysBetween(docDate, ymd(today)));
      const elapsed = Math.max(0, Math.min(totalSpan, daysBetween(docDate, weekEndYmd)));
      const paidByThen = paid * (elapsed / totalSpan);
      outstanding += Math.max(0, total - paidByThen);
    }
    points.push(outstanding);
  }
  return points;
}
export function weeklyOutstandingPI(pis: PurchaseInvoice[], weeks = 12): number[] {
  const today = startOfDay(new Date());
  const points: number[] = [];
  for (let i = weeks - 1; i >= 0; i--) {
    const weekEnd = addDays(today, -i * 7);
    const weekEndYmd = ymd(weekEnd);
    let outstanding = 0;
    for (const pi of pis) {
      const m = (pi.master || pi) as PurchaseInvoiceMaster;
      if (m.cancelled) continue;
      const docDate = String(m.docDate || "").slice(0, 10);
      if (!docDate || docDate > weekEndYmd) continue;
      const total = Number(m.total || m.finalTotal || 0);
      const paid = Number(m.paymentAmt || 0);
      const totalSpan = Math.max(1, daysBetween(docDate, ymd(today)));
      const elapsed = Math.max(0, Math.min(totalSpan, daysBetween(docDate, weekEndYmd)));
      const paidByThen = paid * (elapsed / totalSpan);
      outstanding += Math.max(0, total - paidByThen);
    }
    points.push(outstanding);
  }
  return points;
}

function weeklyTotalsFromMasters(masters: { docDate?: string; total?: number; finalTotal?: number; cancelled?: boolean }[], weeks: number): number[] {
  const today = startOfDay(new Date());
  const points: number[] = new Array(weeks).fill(0);
  for (const m of masters) {
    if (m.cancelled) continue;
    const docDate = String(m.docDate || "").slice(0, 10);
    if (!docDate) continue;
    const days = daysBetween(docDate, ymd(today));
    if (days < 0 || days >= weeks * 7) continue;
    const idx = weeks - 1 - Math.floor(days / 7);
    points[idx] += Number(m.total || m.finalTotal || 0);
  }
  return points;
}

function daysBetween(fromYmd: string, toYmd: string): number {
  const a = new Date(fromYmd).getTime();
  const b = new Date(toYmd).getTime();
  return Math.floor((b - a) / 86_400_000);
}

// ── Date range filtering ──────────────────────────────────────────────────

export type DateRangeKey = "mtd" | "lmtd" | "qtd" | "ytd" | "all";

export const DATE_RANGES: { key: DateRangeKey; label: string }[] = [
  { key: "mtd",  label: "This Month" },
  { key: "lmtd", label: "Last Month" },
  { key: "qtd",  label: "This Quarter" },
  { key: "ytd",  label: "Year to Date" },
  { key: "all",  label: "All Time" },
];

/** Returns [startYmd, endYmd] inclusive bounds for the given range. */
export function rangeBounds(key: DateRangeKey, now = new Date()): [string, string] {
  const y = now.getFullYear();
  const m = now.getMonth();
  const d = now.getDate();
  const today = ymd(new Date(y, m, d));

  if (key === "mtd")  return [ymd(new Date(y, m, 1)), today];
  if (key === "lmtd") {
    const start = new Date(y, m - 1, 1);
    const end   = new Date(y, m, 0); // last day of last month
    return [ymd(start), ymd(end)];
  }
  if (key === "qtd")  {
    const qStart = new Date(y, Math.floor(m / 3) * 3, 1);
    return [ymd(qStart), today];
  }
  if (key === "ytd")  return [`${y}-01-01`, today];
  return ["0000-01-01", "9999-12-31"];
}

/** Filter masters whose docDate falls within [start, end]. */
export function filterByDocDate<T extends { master?: { docDate?: string; cancelled?: boolean } } | { docDate?: string; cancelled?: boolean }>(
  rows: T[],
  start: string,
  end: string
): T[] {
  return rows.filter((r) => {
    const m = (("master" in r && r.master) ? r.master : r) as { docDate?: string };
    const d = String(m.docDate || "").slice(0, 10);
    return !!d && d >= start && d <= end;
  });
}

/** Daily cash-flow projection: starts at 0, applies expected receipts on each
 *  unpaid invoice's due date and expected payments on each unpaid PI's due
 *  date, returns a running net balance per day for the next `days` days. */
export interface CashFlowPoint {
  date: string;        // YYYY-MM-DD
  inflow: number;
  outflow: number;
  net: number;         // cumulative net balance from today (starting at 0)
  events: { kind: "in" | "out"; party: string; amount: number; docNo: string }[];
}

export function cashFlowProjection(invoices: Invoice[], pis: PurchaseInvoice[], days = 90): CashFlowPoint[] {
  const today = startOfDay(new Date());
  const horizon = addDays(today, days - 1);

  const points: CashFlowPoint[] = [];
  for (let i = 0; i < days; i++) {
    const d = addDays(today, i);
    points.push({ date: ymd(d), inflow: 0, outflow: 0, net: 0, events: [] });
  }
  const idx = new Map(points.map((p, i) => [p.date, i]));

  function dueDateFor(m: { dueDate?: string; docDate?: string }): string | null {
    const due = (m.dueDate || m.docDate || "").slice(0, 10);
    if (!due) return null;
    return due;
  }

  for (const inv of invoices) {
    const m = (inv.master || inv) as InvoiceMaster;
    if (m.cancelled) continue;
    const out = Math.max(0, Number(m.total || m.finalTotal || 0) - Number(m.paymentAmt || 0));
    if (out <= 0.005) continue;
    const due = dueDateFor(m);
    if (!due) continue;
    // If overdue (before today), bucket on today (treat as cash needed now).
    const target = due < ymd(today) ? ymd(today) : due > ymd(horizon) ? null : due;
    if (!target) continue;
    const i = idx.get(target);
    if (i == null) continue;
    points[i].inflow += out;
    points[i].events.push({ kind: "in", party: m.debtorName || m.debtorCode || "—", amount: out, docNo: m.docNo || "" });
  }
  for (const pi of pis) {
    const m = (pi.master || pi) as PurchaseInvoiceMaster;
    if (m.cancelled) continue;
    const out = Math.max(0, Number(m.total || m.finalTotal || 0) - Number(m.paymentAmt || 0));
    if (out <= 0.005) continue;
    const due = dueDateFor(m);
    if (!due) continue;
    const target = due < ymd(today) ? ymd(today) : due > ymd(horizon) ? null : due;
    if (!target) continue;
    const i = idx.get(target);
    if (i == null) continue;
    points[i].outflow += out;
    points[i].events.push({ kind: "out", party: m.creditorName || m.creditorCode || "—", amount: out, docNo: m.docNo || "" });
  }

  let running = 0;
  for (const p of points) {
    running += p.inflow - p.outflow;
    p.net = running;
  }
  return points;
}

// ── Activity feed ─────────────────────────────────────────────────────────

export interface ActivityEvent {
  kind: "invoice" | "payment" | "quotation" | "creditnote" | "purchaseinvoice" | "purchasereturn" | "journalentry";
  emoji: string;
  label: string;
  docNo: string;
  party: string;
  amount: number | null;
  date: string;
  href: string;
}

interface MasterRow {
  master?: {
    docNo?: string;
    docDate?: string;
    total?: number;
    finalTotal?: number;
    debtorName?: string;
    debtorCode?: string;
    creditorName?: string;
    creditorCode?: string;
    dealWith?: string;
    description?: string;
    cancelled?: boolean;
  };
  paymentDetails?: { paymentAmt?: number }[];
}

interface FeedSources {
  invoices: MasterRow[];
  payments: MasterRow[];
  quotations: MasterRow[];
  creditNotes: MasterRow[];
  purchaseInvoices: MasterRow[];
  purchaseReturns: MasterRow[];
  journalEntries: MasterRow[];
}

export function buildActivityFeed(src: FeedSources, limit = 20): ActivityEvent[] {
  const events: ActivityEvent[] = [];

  function add(kind: ActivityEvent["kind"], emoji: string, label: string, href: string, rows: MasterRow[], partyKey: "debtor" | "creditor" | "deal" = "debtor") {
    for (const r of rows) {
      const m = r.master || {};
      if (m.cancelled) continue;
      const party = partyKey === "debtor"
        ? (m.debtorName || m.debtorCode || "")
        : partyKey === "creditor"
          ? (m.creditorName || m.creditorCode || "")
          : (m.dealWith || m.description || "");
      const sumPaymentDetails = (r.paymentDetails || []).reduce((s, x) => s + Number(x.paymentAmt || 0), 0);
      const amount = sumPaymentDetails || Number(m.total || m.finalTotal || 0) || null;
      events.push({
        kind, emoji, label,
        docNo: m.docNo || "",
        party: party || "—",
        amount,
        date: String(m.docDate || "").slice(0, 10),
        href,
      });
    }
  }

  add("invoice",         "🧾", "Invoice issued",      "/invoices",          src.invoices,         "debtor");
  add("payment",         "💰", "Payment recorded",    "/payments",          src.payments,         "deal");
  add("quotation",       "📋", "Quotation sent",      "/quotations",        src.quotations,       "debtor");
  add("creditnote",      "↩️",  "Credit note",         "/creditnotes",       src.creditNotes,      "debtor");
  add("purchaseinvoice", "📥", "Purchase invoice",    "/purchase-invoices", src.purchaseInvoices, "creditor");
  add("purchasereturn",  "↪️",  "Purchase return",     "/purchase-returns",  src.purchaseReturns,  "creditor");
  add("journalentry",    "📒", "Journal entry",       "/journal-entries",   src.journalEntries,   "deal");

  return events
    .filter((e) => e.date)
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, limit);
}

// ── helpers ───────────────────────────────────────────────────────────────

function startOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}
function addDays(d: Date, n: number): Date {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}
function ymd(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function lastNMonths(n: number): { key: string; label: string; value: number }[] {
  const now = new Date();
  const out: { key: string; label: string; value: number }[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const label = d.toLocaleString("en-MY", { month: "short" });
    out.push({ key, label, value: 0 });
  }
  return out;
}
