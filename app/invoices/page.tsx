import autocount, { friendly } from "@/lib/autocount";
import { fetchAllPages } from "@/lib/helpers";
import { fetchActiveDebtors, fetchLocations, fetchRevenueLeafAccounts } from "@/lib/page-data";
import { invoiceStatus, type Invoice } from "@/lib/invoice";
import { fmtMYR, fmtDate } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Table, TableHead, TableHeader, TableRow, TableCell, TableBody, TableFooter } from "@/components/ui/table";
import { ConfirmForm } from "@/components/ConfirmForm";
import { ListSearch } from "@/components/ListSearch";
import { InvoiceForm } from "@/components/InvoiceForm";
import { deleteInvoice } from "@/actions/invoices";

export default async function InvoicesPage() {
  let invoices: Invoice[] = [];
  let apiError: string | null = null;
  try {
    invoices = await fetchAllPages<Invoice>(autocount, "/invoice/listing");
  } catch (e) {
    apiError = friendly(e);
  }
  const [debtors, locations, accounts] = await Promise.all([
    fetchActiveDebtors(),
    fetchLocations(),
    fetchRevenueLeafAccounts(),
  ]);

  let sumTotal = 0, sumPaid = 0, sumOutstanding = 0;
  invoices.forEach((inv) => {
    const m = (inv.master ?? inv) as { cancelled?: boolean; total?: number; finalTotal?: number; paymentAmt?: number };
    if (m.cancelled) return;
    const t = Number(m.total || m.finalTotal || 0);
    const p = Number(m.paymentAmt || 0);
    sumTotal += t; sumPaid += p; sumOutstanding += Math.max(0, t - p);
  });

  return (
    <>
      <div className="flex items-center justify-between mb-5">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Invoices</h1>
          <p className="text-sm text-slate-500 mt-0.5">{invoices.length} record{invoices.length === 1 ? "" : "s"} · Sales ledger</p>
        </div>
        <InvoiceForm
          mode="create"
          trigger={<Button size="sm">+ New Invoice</Button>}
          debtors={debtors}
          locations={locations}
          accounts={accounts}
        />
      </div>

      <div className="grid grid-cols-3 gap-4 mb-5">
        <div className="bg-white rounded-lg border border-slate-200 shadow-card px-5 py-3.5">
          <div className="text-[11px] uppercase tracking-wider text-slate-500 font-medium">Total Billed</div>
          <div className="num text-lg text-slate-900 mt-1" style={{ textAlign: "left" }}>{fmtMYR(sumTotal)}</div>
        </div>
        <div className="bg-white rounded-lg border border-slate-200 shadow-card px-5 py-3.5">
          <div className="text-[11px] uppercase tracking-wider text-slate-500 font-medium">Received</div>
          <div className="num text-lg text-emerald-700 mt-1" style={{ textAlign: "left" }}>{fmtMYR(sumPaid)}</div>
        </div>
        <div className="bg-white rounded-lg border border-slate-200 shadow-card px-5 py-3.5">
          <div className="text-[11px] uppercase tracking-wider text-slate-500 font-medium">Outstanding</div>
          <div className={`num text-lg ${sumOutstanding > 0 ? "text-red-700" : "text-slate-900"} mt-1`} style={{ textAlign: "left" }}>
            {fmtMYR(sumOutstanding)}
          </div>
        </div>
      </div>

      {apiError && (
        <div className="p-4 rounded-md bg-red-50 border border-red-200 text-red-800 text-sm mb-4">
          API error: {apiError}
        </div>
      )}

      <Card className="overflow-hidden">
        <ListSearch rowClass="invoice-row" placeholder="Search doc no, debtor…" />
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Doc No</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Debtor</TableHead>
                <TableHead>Due</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead className="text-right">Paid</TableHead>
                <TableHead className="text-right">Outstanding</TableHead>
                <TableHead className="text-center">Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {invoices.length === 0 && (
                <TableRow>
                  <TableCell colSpan={9} className="text-center text-slate-500 text-sm py-12">
                    No invoices found.
                  </TableCell>
                </TableRow>
              )}
              {invoices.map((inv) => {
                const m = (inv.master ?? inv) as { docNo?: string; docDate?: string; dueDate?: string; debtorCode?: string; debtorName?: string; total?: number; finalTotal?: number; paymentAmt?: number };
                const docNo = m.docNo || "";
                const total = Number(m.total || m.finalTotal || 0);
                const paid = Number(m.paymentAmt || 0);
                const outstanding = Math.max(0, total - paid);
                const st = invoiceStatus(inv);
                return (
                  <TableRow key={docNo} className="invoice-row" data-search={`${docNo} ${m.debtorCode || ""} ${m.debtorName || ""}`.toLowerCase()}>
                    <TableCell className="font-mono text-xs text-slate-700">{docNo}</TableCell>
                    <TableCell className="tabular text-slate-700">{fmtDate(m.docDate)}</TableCell>
                    <TableCell>
                      <div className="text-slate-900 truncate max-w-[240px]">{m.debtorName}</div>
                      <div className="font-mono text-[11px] text-slate-500">{m.debtorCode}</div>
                    </TableCell>
                    <TableCell className="tabular text-slate-700">{fmtDate(m.dueDate)}</TableCell>
                    <TableCell className="num text-slate-900">{fmtMYR(total)}</TableCell>
                    <TableCell className="num text-emerald-700">{paid > 0 ? fmtMYR(paid) : "—"}</TableCell>
                    <TableCell className={`num ${outstanding > 0 ? "text-slate-900 font-semibold" : "text-slate-400"}`}>
                      {outstanding > 0 ? fmtMYR(outstanding) : "—"}
                    </TableCell>
                    <TableCell className="text-center">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-medium ${st.color}`}>{st.label}</span>
                    </TableCell>
                    <TableCell className="text-right whitespace-nowrap space-x-1">
                      <InvoiceForm
                        mode="edit"
                        initialDocNo={docNo}
                        debtors={debtors}
                        locations={locations}
                        accounts={accounts}
                        trigger={
                          <Button variant="ghost" size="sm" className="text-xs h-auto px-2 py-1 text-brand-600 hover:underline">
                            Edit
                          </Button>
                        }
                      />
                      <ConfirmForm
                        action={deleteInvoice.bind(null, docNo)}
                        message={`Delete invoice ${docNo}?`}
                        label="Delete"
                      />
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
            {invoices.length > 0 && (
              <TableFooter>
                <TableRow>
                  <TableCell colSpan={4} className="font-semibold text-slate-900">Total ({invoices.length} invoices)</TableCell>
                  <TableCell className="num text-slate-900 font-bold">{fmtMYR(sumTotal)}</TableCell>
                  <TableCell className="num text-emerald-700 font-bold">{fmtMYR(sumPaid)}</TableCell>
                  <TableCell className="num text-red-700 font-bold">{fmtMYR(sumOutstanding)}</TableCell>
                  <TableCell colSpan={2} />
                </TableRow>
              </TableFooter>
            )}
          </Table>
        </div>
      </Card>
    </>
  );
}
