import autocount, { friendly } from "@/lib/autocount";
import { fetchAllPages } from "@/lib/helpers";
import { fetchActiveDebtors, fetchActiveCreditors, fetchAllLeafAccounts } from "@/lib/page-data";
import { getInUseLookups } from "@/lib/in-use-lookups";
import { fmtMYR, fmtDate } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Table, TableHead, TableHeader, TableRow, TableCell, TableBody } from "@/components/ui/table";
import { ConfirmForm } from "@/components/ConfirmForm";
import { ListSearch } from "@/components/ListSearch";
import { PaymentForm } from "@/components/PaymentForm";
import { deletePayment } from "@/actions/payments";

interface Payment {
  master?: {
    docNo?: string;
    docDate?: string;
    docType?: string;
    dealWith?: string;
    description?: string;
    currencyCode?: string;
    total?: number;
  };
  details?: { amount?: number }[];
}

export default async function PaymentsPage() {
  let payments: Payment[] = [];
  let apiError: string | null = null;
  try {
    payments = await fetchAllPages<Payment>(autocount, "/payment/listing");
  } catch (e) {
    apiError = friendly(e);
  }
  const [debtors, creditors, accounts, lookups] = await Promise.all([
    fetchActiveDebtors(),
    fetchActiveCreditors(),
    fetchAllLeafAccounts(),
    getInUseLookups(),
  ]);
  const { currencies } = lookups;

  return (
    <>
      <div className="flex items-center justify-between mb-5">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Payments</h1>
          <p className="text-sm text-slate-500 mt-0.5">{payments.length} record{payments.length === 1 ? "" : "s"} · Cash book entries</p>
        </div>
        <PaymentForm
          mode="create"
          trigger={<Button size="sm">+ New Payment</Button>}
          debtors={debtors}
          creditors={creditors}
          accounts={accounts}
          currencies={currencies}
        />
      </div>

      {apiError && (
        <div className="p-4 rounded-md bg-red-50 border border-red-200 text-red-800 text-sm mb-4">
          API error: {apiError}
        </div>
      )}

      <Card className="overflow-hidden">
        <ListSearch rowClass="payment-row" placeholder="Search doc no, party…" />
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Doc No</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Party</TableHead>
                <TableHead>Description</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {payments.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} className="text-center text-slate-500 text-sm py-12">
                    No payments yet.
                  </TableCell>
                </TableRow>
              )}
              {payments.map((p) => {
                const m = p.master || {};
                const docNo = m.docNo || "";
                const amount = Number(m.total || p.details?.[0]?.amount || 0);
                return (
                  <TableRow key={docNo} className="payment-row" data-search={`${docNo} ${m.dealWith || ""} ${m.description || ""}`.toLowerCase()}>
                    <TableCell className="font-mono text-xs text-slate-700">{docNo}</TableCell>
                    <TableCell className="tabular text-slate-700">{fmtDate(m.docDate)}</TableCell>
                    <TableCell>
                      <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-slate-100 text-slate-700">{m.docType || ""}</span>
                    </TableCell>
                    <TableCell className="text-slate-600 font-mono text-xs">{m.dealWith || ""}</TableCell>
                    <TableCell className="text-slate-700 truncate max-w-[280px]">{m.description}</TableCell>
                    <TableCell className="num text-slate-900">{fmtMYR(amount)}</TableCell>
                    <TableCell className="text-right whitespace-nowrap space-x-1">
                      <PaymentForm
                        mode="edit"
                        initialDocNo={docNo}
                        debtors={debtors}
                        creditors={creditors}
                        accounts={accounts}
                        currencies={currencies}
                        trigger={
                          <Button variant="ghost" size="sm" className="text-xs h-auto px-2 py-1 text-brand-600 hover:underline">
                            Edit
                          </Button>
                        }
                      />
                      <ConfirmForm
                        action={deletePayment.bind(null, docNo)}
                        message={`Delete payment ${docNo}?`}
                        label="Delete"
                      />
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </Card>
    </>
  );
}
