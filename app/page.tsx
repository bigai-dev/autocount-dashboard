import Link from "next/link";
import autocount from "@/lib/autocount";
import { fetchAllPages, listData } from "@/lib/helpers";
import { computeAR, type Invoice } from "@/lib/invoice";
import {
  computeAP,
  topDebtorsByOutstanding,
  topCreditorsByOwed,
  revenueByMonth,
  expenseByMonth,
  cashFlowProjection,
  buildActivityFeed,
  weeklyInvoiceAmounts,
  weeklyPurchaseAmounts,
  weeklyOutstanding,
  weeklyOutstandingPI,
  rangeBounds,
  filterByDocDate,
  dailySales,
  DATE_RANGES,
  type DateRangeKey,
  type PurchaseInvoice,
} from "@/lib/dashboard";
import { fmtMYR, fmtDate } from "@/lib/format";
import { MiniBarChart } from "@/components/MiniBarChart";
import { MiniLineChart } from "@/components/MiniLineChart";
import { MiniSparkline } from "@/components/MiniSparkline";
import { SalesChart } from "@/components/SalesChart";
import { SalesRangeSelect } from "@/components/SalesRangeSelect";

async function safeCount(endpoint: string, params: Record<string, unknown> = {}): Promise<number | null> {
  try {
    const { data } = await autocount.get(endpoint, { params: { page: 1, ...params } });
    if (typeof (data as { totalCount?: number })?.totalCount === "number") {
      return (data as { totalCount: number }).totalCount;
    }
    return listData(data).length;
  } catch {
    return null;
  }
}

async function fetchAll<T>(path: string): Promise<T[]> {
  try {
    return await fetchAllPages<T>(autocount, path);
  } catch {
    return [];
  }
}

interface DashboardSearchParams { range?: string; salesRange?: string }

const SALES_RANGE_OPTIONS = [
  { value: "7",   label: "Last 7 days" },
  { value: "30",  label: "Last 30 days" },
  { value: "90",  label: "Last 90 days" },
  { value: "180", label: "Last 180 days" },
  { value: "365", label: "Last 12 months" },
];

export default async function DashboardPage({
  searchParams,
}: {
  searchParams?: Promise<DashboardSearchParams>;
}) {
  const apiConfigured = !!process.env.AUTOCOUNT_API_KEY && process.env.AUTOCOUNT_API_KEY !== "your_api_key_here";

  const sp = (await searchParams) || {};
  const rangeKey: DateRangeKey = (DATE_RANGES.find((r) => r.key === sp.range)?.key) || "ytd";
  const [rangeStart, rangeEnd] = rangeBounds(rangeKey);
  const rangeLabel = DATE_RANGES.find((r) => r.key === rangeKey)?.label || "Year to Date";

  const salesRangeRaw = SALES_RANGE_OPTIONS.find((o) => o.value === sp.salesRange)?.value || "30";
  const salesDays = parseInt(salesRangeRaw, 10);

  const [
    debtorCount, creditorCount, paymentCount,
    invoices, purchaseInvoices, payments, quotations,
    creditNotes, purchaseReturns, journalEntries,
  ] = await Promise.all([
    safeCount("/debtor/listing", { activeOnly: false }),
    safeCount("/creditor/listing", { activeOnly: false }),
    safeCount("/payment/listing"),
    fetchAll<Invoice>("/invoice/listing"),
    fetchAll<PurchaseInvoice>("/purchaseinvoice/listing"),
    fetchAll<{ master?: Record<string, unknown>; paymentDetails?: { paymentAmt?: number }[] }>("/payment/listing"),
    fetchAll<{ master?: Record<string, unknown> }>("/quotation/listing"),
    fetchAll<{ master?: Record<string, unknown> }>("/creditnote/listing"),
    fetchAll<{ master?: Record<string, unknown> }>("/purchasereturn/listing"),
    fetchAll<{ master?: Record<string, unknown> }>("/journalentry/listing"),
  ]);

  // Range-scoped slices for "Total Billed", "Total Purchases", and Top N
  const invoicesInRange = filterByDocDate(invoices, rangeStart, rangeEnd);
  const purchaseInvoicesInRange = filterByDocDate(purchaseInvoices, rangeStart, rangeEnd);

  const ar = computeAR(invoices);                      // outstanding is point-in-time
  const ap = computeAP(purchaseInvoices);
  const arRange = computeAR(invoicesInRange);          // for "Total Billed (range)"
  const apRange = computeAP(purchaseInvoicesInRange);
  const topDebtors = topDebtorsByOutstanding(invoicesInRange, 5);
  const topCreditors = topCreditorsByOwed(purchaseInvoicesInRange, 5);
  const revMonths = revenueByMonth(invoices, creditNotes, 6); // net of credit notes
  const expMonths = expenseByMonth(purchaseInvoices, 6);
  const cashFlow = cashFlowProjection(invoices, purchaseInvoices, 90);

  // Daily sales widget — net of credit notes (matches AutoCount's "Sales" metric)
  const sales = dailySales(invoices, creditNotes, salesDays);
  const salesTotal = sales.reduce((s, p) => s + p.value, 0);
  const salesStartLabel = sales.length ? fmtDate(sales[0].date) : "";
  const salesEndLabel   = sales.length ? fmtDate(sales[sales.length - 1].date) : "";

  // Sparkline series — last 12 weeks
  const sparkAR        = weeklyOutstanding(invoices, 12);
  const sparkAP        = weeklyOutstandingPI(purchaseInvoices, 12);
  const sparkBilled    = weeklyInvoiceAmounts(invoices, 12);
  const sparkPurchased = weeklyPurchaseAmounts(purchaseInvoices, 12);
  const activity = buildActivityFeed({
    invoices, payments, quotations, creditNotes, purchaseInvoices, purchaseReturns, journalEntries,
  }, 20);
  const todayYmd = new Date().toISOString().slice(0, 10);
  const totalIn = cashFlow.reduce((s, p) => s + p.inflow, 0);
  const totalOut = cashFlow.reduce((s, p) => s + p.outflow, 0);
  const finalNet = cashFlow.length ? cashFlow[cashFlow.length - 1].net : 0;
  const minNet = cashFlow.reduce((acc, p) => (p.net < acc ? p.net : acc), 0);

  const buckets: [label: string, value: number, color: string][] = [
    ["Current / Not due", ar.aging.current, "bg-emerald-500"],
    ["1–30 days", ar.aging.d30, "bg-amber-400"],
    ["31–60 days", ar.aging.d60, "bg-orange-500"],
    ["61–90 days", ar.aging.d90, "bg-red-500"],
    ["Over 90 days", ar.aging.over90, "bg-red-700"],
  ];
  const grand = buckets.reduce((s, [, v]) => s + v, 0) || 1;

  const quickActions: { label: string; href: string; emoji: string }[] = [
    { label: "New Invoice",          href: "/invoices",           emoji: "🧾" },
    { label: "Record Payment",       href: "/payments",           emoji: "💰" },
    { label: "New Quotation",        href: "/quotations",         emoji: "📋" },
    { label: "New Purchase Invoice", href: "/purchase-invoices",  emoji: "📥" },
  ];

  return (
    <>
      {!apiConfigured && (
        <div className="mb-6 p-4 rounded-lg bg-yellow-50 border border-yellow-200 text-yellow-800 text-sm">
          <strong>API not configured.</strong> Set <code>AUTOCOUNT_API_KEY</code> and{" "}
          <code>AUTOCOUNT_KEY_ID</code> in <code>.env.local</code>, then restart.
        </div>
      )}

      {/* Quick actions */}
      <div className="mb-6 grid grid-cols-2 lg:grid-cols-4 gap-3">
        {quickActions.map((qa) => (
          <Link
            key={qa.href}
            href={qa.href}
            className="bg-white rounded-lg border border-slate-200 hover:border-brand-200 hover:shadow-card transition px-4 py-3 flex items-center gap-3"
          >
            <span className="text-xl" aria-hidden>{qa.emoji}</span>
            <div className="text-sm font-medium text-slate-800">{qa.label}</div>
            <span className="ml-auto text-slate-300">→</span>
          </Link>
        ))}
      </div>

      {/* Sales widget */}
      <div id="sales" className="bg-white rounded-lg border border-slate-200 shadow-card mb-6">
        <div className="px-5 pt-5 pb-3 flex items-start justify-between gap-3">
          <div>
            <div className="text-[11px] uppercase tracking-wider text-slate-500 font-medium">Sales</div>
            <div className="mt-1 num text-3xl text-sky-500" style={{ textAlign: "left" }}>
              {fmtMYR(salesTotal)}
            </div>
            {salesStartLabel && (
              <div className="mt-1 text-xs text-slate-600">
                {salesStartLabel} – {salesEndLabel}
              </div>
            )}
          </div>
          <SalesRangeSelect value={salesRangeRaw} options={SALES_RANGE_OPTIONS} />
        </div>
        <div className="px-3 pb-4">
          <SalesChart points={sales} height={280} />
        </div>
      </div>

      {/* Date range tabs */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <span className="text-xs uppercase tracking-wider text-slate-500 font-medium mr-1">Period:</span>
        {DATE_RANGES.map((r) => {
          const active = r.key === rangeKey;
          return (
            <Link
              key={r.key}
              href={`/?range=${r.key}`}
              className={`text-xs px-3 py-1.5 rounded-md border transition ${
                active
                  ? "bg-brand-500 border-brand-500 text-white"
                  : "bg-white border-slate-200 text-slate-700 hover:border-brand-200"
              }`}
            >
              {r.label}
            </Link>
          );
        })}
      </div>

      {/* AR row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
        <KpiCard
          label="Accounts Receivable"
          value={fmtMYR(ar.outstanding)}
          hint={`${invoices.length} invoice${invoices.length === 1 ? "" : "s"} · ${fmtMYR(ar.paid)} received`}
          spark={{ values: sparkAR, stroke: "stroke-emerald-500", fill: "fill-emerald-100/60" }}
        />
        <KpiCard
          label="AR Overdue"
          value={fmtMYR(ar.overdue)}
          valueClass={ar.overdue > 0 ? "text-red-700" : ""}
          hint={ar.overdue > 0 ? "Action required" : "All invoices on track"}
        />
        <KpiCard
          label={`Total Billed (${rangeLabel})`}
          value={fmtMYR(arRange.total)}
          hint={`${arRange.total > 0 ? Math.round((arRange.paid / arRange.total) * 100) : 0}% collected`}
          spark={{ values: sparkBilled, stroke: "stroke-brand-500", fill: "fill-brand-100/60" }}
        />
        <div className="bg-white rounded-lg border border-slate-200 shadow-card p-5">
          <div className="text-[11px] uppercase tracking-wider text-slate-500 font-medium">Ledger Accounts</div>
          <div className="mt-2 flex items-baseline gap-3">
            <div>
              <div className="num text-2xl text-slate-900" style={{ textAlign: "left" }}>
                {debtorCount === null ? "—" : debtorCount}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">Debtors</div>
            </div>
            <div className="text-slate-300">·</div>
            <div>
              <div className="num text-2xl text-slate-900" style={{ textAlign: "left" }}>
                {creditorCount === null ? "—" : creditorCount}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">Creditors</div>
            </div>
          </div>
          <div className="mt-1 text-xs text-slate-500">{paymentCount === null ? "—" : paymentCount} cash book entries</div>
        </div>
      </div>

      {/* AP row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <KpiCard
          label="Accounts Payable"
          value={fmtMYR(ap.outstanding)}
          hint={`${purchaseInvoices.length} bill${purchaseInvoices.length === 1 ? "" : "s"} · ${fmtMYR(ap.paid)} paid`}
          spark={{ values: sparkAP, stroke: "stroke-rose-500", fill: "fill-rose-100/60" }}
        />
        <KpiCard
          label="AP Overdue"
          value={fmtMYR(ap.overdue)}
          valueClass={ap.overdue > 0 ? "text-red-700" : ""}
          hint={ap.overdue > 0 ? "Pay soon" : "All bills on track"}
        />
        <KpiCard
          label={`Total Purchases (${rangeLabel})`}
          value={fmtMYR(apRange.total)}
          hint={`${apRange.total > 0 ? Math.round((apRange.paid / apRange.total) * 100) : 0}% paid`}
          spark={{ values: sparkPurchased, stroke: "stroke-rose-400", fill: "fill-rose-100/60" }}
        />
        <KpiCard
          label="Net Position"
          value={fmtMYR(ar.outstanding - ap.outstanding)}
          valueClass={ar.outstanding - ap.outstanding < 0 ? "text-red-700" : "text-emerald-700"}
          hint="Receivables minus payables"
        />
      </div>

      {/* Trend chart full width */}
      <div className="bg-white rounded-lg border border-slate-200 shadow-card mb-6">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Revenue vs Expense — last 6 months</h2>
            <p className="text-xs text-slate-500 mt-0.5">From invoices and purchase invoices</p>
          </div>
        </div>
        <div className="p-5">
          <MiniBarChart
            labels={revMonths.map((m) => m.label)}
            series={[
              { name: "Revenue", color: "fill-emerald-500", data: revMonths.map((m) => m.value) },
              { name: "Expense", color: "fill-rose-400",    data: expMonths.map((m) => m.value) },
            ]}
            height={180}
          />
        </div>
      </div>

      {/* 90-day cash flow projection */}
      <div className="bg-white rounded-lg border border-slate-200 shadow-card mb-6">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">90-Day Cash Flow Projection</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Running net flow assuming each unpaid invoice/bill settles on its due date
            </p>
          </div>
          <div className="text-right text-[11px] text-slate-500 leading-tight">
            <div>
              <span className="text-emerald-600">+{fmtMYR(totalIn)}</span>{" "}
              <span className="text-rose-600">−{fmtMYR(totalOut)}</span>
            </div>
            <div>
              ending: <span className={finalNet < 0 ? "text-rose-700 font-semibold" : "text-emerald-700 font-semibold"}>{fmtMYR(finalNet)}</span>
            </div>
          </div>
        </div>
        <div className="p-5">
          {cashFlow.length === 0 || (totalIn === 0 && totalOut === 0) ? (
            <div className="text-center py-12 text-sm text-slate-500">
              No outstanding invoices or bills with due dates in the next 90 days.
            </div>
          ) : (
            <>
              <MiniLineChart
                points={cashFlow.map((p) => ({
                  x: p.date,
                  y: p.net,
                  hover: `${p.date} · in: ${fmtMYR(p.inflow)} · out: ${fmtMYR(p.outflow)} · net: ${fmtMYR(p.net)}`,
                }))}
                marker={todayYmd}
                height={200}
              />
              {minNet < 0 && (
                <div className="mt-3 p-3 rounded bg-rose-50 border border-rose-200 text-rose-800 text-xs">
                  ⚠ Projected to dip {fmtMYR(minNet)} below the starting balance — chase outstanding receivables or stagger AP payments.
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Aging + Top Debtors + Top Creditors grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bg-white rounded-lg border border-slate-200 shadow-card">
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">AR Aging Summary</h2>
              <p className="text-xs text-slate-500 mt-0.5">Outstanding receivables (now)</p>
            </div>
          </div>
          <div className="p-5">
            <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden flex mb-5">
              {buckets.map(([, v, color]) => {
                const pct = (v / grand) * 100;
                return pct > 0 ? <div key={color} className={color} style={{ width: `${pct}%` }} /> : null;
              })}
            </div>
            <table className="w-full dense">
              <thead>
                <tr className="text-[11px] uppercase tracking-wide text-slate-500 border-b border-slate-100">
                  <th className="text-left py-2 font-medium">Aging bucket</th>
                  <th className="text-right py-2 font-medium">Amount (RM)</th>
                  <th className="text-right py-2 font-medium w-16">%</th>
                </tr>
              </thead>
              <tbody>
                {buckets.map(([label, v, color]) => (
                  <tr key={label} className="border-b border-slate-50 last:border-0">
                    <td className="py-2.5 text-slate-700 flex items-center gap-2">
                      <span className={`w-2 h-2 rounded-full ${color}`} />
                      {label}
                    </td>
                    <td className="py-2.5 num text-slate-900">
                      {Number(v).toLocaleString("en-MY", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                    <td className="py-2.5 num text-slate-500">{Math.round((v / grand) * 100)}%</td>
                  </tr>
                ))}
                <tr className="border-t-2 border-slate-200">
                  <td className="py-3 text-slate-900 font-semibold">Total Outstanding</td>
                  <td className="py-3 num text-slate-900 font-semibold">
                    {Number(ar.outstanding).toLocaleString("en-MY", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                  <td className="py-3 num text-slate-900 font-semibold">100%</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <Leaderboard
          title="Top Customers by Outstanding"
          subtitle={`Who owes you the most · ${rangeLabel}`}
          rows={topDebtors}
          emptyText="No outstanding balances"
          barColor="bg-brand-500"
          viewAllHref="/debtors"
        />

        <Leaderboard
          title="Top Suppliers by Owed"
          subtitle={`Who you owe the most · ${rangeLabel}`}
          rows={topCreditors}
          emptyText="Nothing outstanding to suppliers"
          barColor="bg-rose-400"
          viewAllHref="/creditors"
        />
      </div>

      {/* Activity feed full width */}
      <div className="mt-4 bg-white rounded-lg border border-slate-200 shadow-card">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Recent Activity</h2>
            <p className="text-xs text-slate-500 mt-0.5">Across all modules, newest first</p>
          </div>
        </div>
        <div className="divide-y divide-slate-100">
          {activity.length === 0 && <div className="p-6 text-center text-sm text-slate-500">No activity yet</div>}
          {activity.map((e, i) => (
            <Link
              key={`${e.kind}-${e.docNo}-${i}`}
              href={e.href}
              className="px-5 py-3 flex items-center gap-3 hover:bg-slate-50"
            >
              <span className="text-lg flex-shrink-0" aria-hidden>{e.emoji}</span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-slate-800">{e.label}</span>
                  <span className="font-mono text-xs text-slate-500">{e.docNo}</span>
                </div>
                <div className="text-xs text-slate-500 truncate">
                  {e.party} · {fmtDate(e.date)}
                </div>
              </div>
              {e.amount !== null && (
                <div className="num text-sm text-slate-900 flex-shrink-0">{fmtMYR(e.amount)}</div>
              )}
            </Link>
          ))}
        </div>
      </div>
    </>
  );
}

function Leaderboard({
  title, subtitle, rows, emptyText, barColor, viewAllHref,
}: {
  title: string;
  subtitle: string;
  rows: { code: string; name: string; outstanding: number; count: number }[];
  emptyText: string;
  barColor: string;
  viewAllHref: string;
}) {
  const grand = rows.reduce((s, d) => s + d.outstanding, 0) || 1;
  return (
    <div className="bg-white rounded-lg border border-slate-200 shadow-card">
      <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
          <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
        </div>
        <Link href={viewAllHref} className="text-xs text-brand-600 hover:text-brand-800 font-medium">
          View all →
        </Link>
      </div>
      <div className="p-5">
        {rows.length === 0 ? (
          <div className="text-center py-6 text-sm text-slate-500">{emptyText}</div>
        ) : (
          <ol className="space-y-3">
            {rows.map((d, i) => {
              const pct = (d.outstanding / grand) * 100;
              return (
                <li key={d.code} className="space-y-1">
                  <div className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-slate-400 text-xs w-4">{i + 1}.</span>
                      <span className="font-medium text-slate-800 truncate">{d.name}</span>
                      <span className="text-[11px] text-slate-400 font-mono">{d.code}</span>
                    </div>
                    <div className="num text-slate-900 ml-3 flex-shrink-0">{fmtMYR(d.outstanding)}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                      <div className={`h-full ${barColor}`} style={{ width: `${pct}%` }} />
                    </div>
                    <span className="text-[11px] text-slate-500 w-20 text-right">
                      {d.count} doc · {Math.round(pct)}%
                    </span>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </div>
  );
}

function KpiCard({
  label, value, valueClass = "text-slate-900", hint, spark,
}: {
  label: string;
  value: string;
  valueClass?: string;
  hint: string;
  spark?: { values: number[]; stroke: string; fill: string };
}) {
  return (
    <div className="bg-white rounded-lg border border-slate-200 shadow-card p-5">
      <div className="text-[11px] uppercase tracking-wider text-slate-500 font-medium">{label}</div>
      <div className={`mt-2 num text-2xl ${valueClass}`} style={{ textAlign: "left" }}>
        {value}
      </div>
      {spark && spark.values.some((v) => v > 0) && (
        <div className="mt-2 -mx-1">
          <MiniSparkline values={spark.values} stroke={spark.stroke} fill={spark.fill} />
        </div>
      )}
      <div className="mt-1 text-xs text-slate-500">{hint}</div>
    </div>
  );
}
