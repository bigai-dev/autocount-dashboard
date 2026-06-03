export interface InvoiceMaster {
  docNo?: string;
  docDate?: string;
  dueDate?: string;
  debtorCode?: string;
  debtorName?: string;
  total?: number;
  finalTotal?: number;
  paymentAmt?: number;
  cancelled?: boolean;
  [k: string]: unknown;
}

export interface Invoice {
  master?: InvoiceMaster;
  [k: string]: unknown;
}

export interface InvoiceStatus {
  label: string;
  color: string;
}

export function invoiceStatus(inv: Invoice): InvoiceStatus {
  const m = (inv.master || inv) as InvoiceMaster;
  if (m.cancelled) return { label: "Voided", color: "bg-gray-100 text-gray-600" };
  const total = Number(m.total || m.finalTotal || 0);
  const paid = Number(m.paymentAmt || 0);
  const outstanding = total - paid;
  if (outstanding <= 0.005) {
    return { label: "Paid", color: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200" };
  }
  const today = new Date().toISOString().slice(0, 10);
  if (m.dueDate && String(m.dueDate).slice(0, 10) < today) {
    const due = new Date(String(m.dueDate).slice(0, 10));
    const todayD = new Date(today);
    const days = Math.floor((todayD.getTime() - due.getTime()) / 86_400_000);
    return { label: `Overdue ${days}d`, color: "bg-red-50 text-red-700 ring-1 ring-red-200" };
  }
  if (paid > 0) return { label: "Partial", color: "bg-amber-50 text-amber-700 ring-1 ring-amber-200" };
  return { label: "Outstanding", color: "bg-slate-100 text-slate-700 ring-1 ring-slate-200" };
}

export interface AR {
  total: number;
  paid: number;
  outstanding: number;
  overdue: number;
  aging: { current: number; d30: number; d60: number; d90: number; over90: number };
}

export function computeAR(invoices: Invoice[]): AR {
  const today = new Date().toISOString().slice(0, 10);
  let outstanding = 0;
  let overdue = 0;
  let paid = 0;
  let total = 0;
  const aging = { current: 0, d30: 0, d60: 0, d90: 0, over90: 0 };
  for (const inv of invoices) {
    const m = (inv.master || inv) as InvoiceMaster;
    if (m.cancelled) continue;
    const t = Number(m.total || m.finalTotal || 0);
    const p = Number(m.paymentAmt || 0);
    const out = Math.max(0, t - p);
    total += t;
    paid += p;
    outstanding += out;
    if (out > 0.005 && m.dueDate) {
      const due = String(m.dueDate).slice(0, 10);
      if (due < today) {
        overdue += out;
        const days = Math.floor((new Date(today).getTime() - new Date(due).getTime()) / 86_400_000);
        if (days <= 30) aging.d30 += out;
        else if (days <= 60) aging.d60 += out;
        else if (days <= 90) aging.d90 += out;
        else aging.over90 += out;
      } else {
        aging.current += out;
      }
    } else if (out > 0.005) {
      aging.current += out;
    }
  }
  return { total, paid, outstanding, overdue, aging };
}
