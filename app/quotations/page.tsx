import autocount, { friendly } from "@/lib/autocount";
import { fetchAllPages } from "@/lib/helpers";
import { fetchActiveDebtors, fetchLocations, fetchRevenueLeafAccounts } from "@/lib/page-data";
import { getInUseLookups } from "@/lib/in-use-lookups";
import { fmtMYR, fmtDate } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Table, TableHead, TableHeader, TableRow, TableCell, TableBody } from "@/components/ui/table";
import { ConfirmForm } from "@/components/ConfirmForm";
import { ListSearch } from "@/components/ListSearch";
import { QuotationForm } from "@/components/QuotationForm";
import { deleteQuotation, voidQuotation } from "@/actions/quotations";

interface Quotation {
  master?: {
    docNo?: string;
    docDate?: string;
    debtorCode?: string;
    debtorName?: string;
    validity?: string;
    total?: number;
    finalTotal?: number;
  };
}

export default async function QuotationsPage() {
  let quotations: Quotation[] = [];
  let apiError: string | null = null;
  try {
    quotations = await fetchAllPages<Quotation>(autocount, "/quotation/listing");
  } catch (e) {
    apiError = friendly(e);
  }
  const [debtors, locations, accounts, lookups] = await Promise.all([
    fetchActiveDebtors(),
    fetchLocations(),
    fetchRevenueLeafAccounts(),
    getInUseLookups(),
  ]);
  const { creditTerms } = lookups;

  return (
    <>
      <div className="flex items-center justify-between mb-5">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Quotations</h1>
          <p className="text-sm text-slate-500 mt-0.5">{quotations.length} record{quotations.length === 1 ? "" : "s"} · Sales pipeline</p>
        </div>
        <QuotationForm
          mode="create"
          trigger={<Button size="sm">+ New Quotation</Button>}
          debtors={debtors}
          locations={locations}
          accounts={accounts}
          creditTerms={creditTerms}
        />
      </div>

      {apiError && (
        <div className="p-4 rounded-md bg-red-50 border border-red-200 text-red-800 text-sm mb-4">
          API error: {apiError}
        </div>
      )}

      <Card className="overflow-hidden">
        <ListSearch rowClass="quote-row" placeholder="Search doc no, debtor…" />
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Doc No</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Debtor</TableHead>
                <TableHead>Validity</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {quotations.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="text-center text-slate-500 text-sm py-12">
                    No quotations.
                  </TableCell>
                </TableRow>
              )}
              {quotations.map((q) => {
                const m = q.master || {};
                const docNo = m.docNo || "";
                const total = Number(m.total || m.finalTotal || 0);
                return (
                  <TableRow key={docNo} className="quote-row" data-search={`${docNo} ${m.debtorCode || ""} ${m.debtorName || ""}`.toLowerCase()}>
                    <TableCell className="font-mono text-xs text-slate-700">{docNo}</TableCell>
                    <TableCell className="tabular text-slate-700">{fmtDate(m.docDate)}</TableCell>
                    <TableCell>
                      <div className="text-slate-900 truncate max-w-[240px]">{m.debtorName}</div>
                      <div className="font-mono text-[11px] text-slate-500">{m.debtorCode}</div>
                    </TableCell>
                    <TableCell className="text-slate-600 text-xs">{m.validity}</TableCell>
                    <TableCell className="num text-slate-900">{fmtMYR(total)}</TableCell>
                    <TableCell className="text-right whitespace-nowrap space-x-1">
                      <QuotationForm
                        mode="edit"
                        initialDocNo={docNo}
                        debtors={debtors}
                        locations={locations}
                        accounts={accounts}
                        creditTerms={creditTerms}
                        trigger={
                          <Button variant="ghost" size="sm" className="text-xs h-auto px-2 py-1 text-brand-600 hover:underline">
                            Edit
                          </Button>
                        }
                      />
                      <ConfirmForm
                        action={voidQuotation.bind(null, docNo)}
                        message={`Void quotation ${docNo}?`}
                        label="Void"
                        variant="warning"
                      />
                      <ConfirmForm
                        action={deleteQuotation.bind(null, docNo)}
                        message={`Delete quotation ${docNo}?`}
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
