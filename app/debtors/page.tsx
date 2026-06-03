import autocount, { friendly } from "@/lib/autocount";
import { fetchAllPages } from "@/lib/helpers";
import { getInUseLookups } from "@/lib/in-use-lookups";
import { DebtorForm } from "@/components/DebtorForm";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Table, TableHead, TableHeader, TableRow, TableCell, TableBody } from "@/components/ui/table";
import { ConfirmForm } from "@/components/ConfirmForm";
import { deleteDebtor } from "@/actions/debtors";
import { ListSearch } from "@/components/ListSearch";

interface Debtor {
  accNo?: string;
  AccNo?: string;
  companyName?: string;
  CompanyName?: string;
  currencyCode?: string;
  CurrencyCode?: string;
}

export default async function DebtorsPage() {
  let debtors: Debtor[] = [];
  let apiError: string | null = null;
  try {
    debtors = await fetchAllPages<Debtor>(autocount, "/debtor/listing", { activeOnly: false });
  } catch (e) {
    apiError = friendly(e);
  }
  const { creditTerms, currencies } = await getInUseLookups();

  return (
    <>
      <div className="flex items-center justify-between mb-5">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Debtors <span className="text-slate-400 text-sm font-normal">· Customers</span>
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {debtors.length} record{debtors.length === 1 ? "" : "s"} · AR sub-ledger
          </p>
        </div>
        <DebtorForm
          mode="create"
          trigger={<Button size="sm">+ New Debtor</Button>}
          creditTerms={creditTerms}
          currencies={currencies}
        />
      </div>

      {apiError && (
        <div className="p-4 rounded-md bg-red-50 border border-red-200 text-red-800 text-sm mb-4">
          API error: {apiError}
        </div>
      )}

      <Card className="overflow-hidden">
        <ListSearch rowClass="debtor-row" placeholder="Search by code or name…" />
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Code</TableHead>
                <TableHead>Company Name</TableHead>
                <TableHead>Currency</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody id="debtor-rows">
              {debtors.length === 0 && (
                <TableRow>
                  <TableCell colSpan={4} className="text-center text-slate-500 text-sm py-12">
                    No debtors yet.
                  </TableCell>
                </TableRow>
              )}
              {debtors.map((d) => {
                const accNo = d.accNo || d.AccNo || "";
                const companyName = d.companyName || d.CompanyName || "";
                const currency = d.currencyCode || d.CurrencyCode || "";
                return (
                  <TableRow
                    key={accNo}
                    className="debtor-row"
                    data-search={`${accNo} ${companyName}`.toLowerCase()}
                  >
                    <TableCell className="font-mono text-xs text-slate-700">{accNo}</TableCell>
                    <TableCell className="text-slate-900 font-medium">{companyName}</TableCell>
                    <TableCell className="text-slate-600">{currency}</TableCell>
                    <TableCell className="text-right whitespace-nowrap space-x-1">
                      <DebtorForm
                        mode="edit"
                        initialCode={accNo}
                        creditTerms={creditTerms}
                        currencies={currencies}
                        trigger={
                          <Button variant="ghost" size="sm" className="text-xs h-auto px-2 py-1 text-brand-600 hover:underline">
                            Edit
                          </Button>
                        }
                      />
                      <ConfirmForm
                        action={deleteDebtor.bind(null, accNo)}
                        message={`Delete debtor ${accNo}?`}
                        label="Delete"
                        variant="ghost"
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
