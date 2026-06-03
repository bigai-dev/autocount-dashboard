import autocount, { friendly } from "@/lib/autocount";
import { fetchAllPages } from "@/lib/helpers";
import { getInUseLookups } from "@/lib/in-use-lookups";
import { CreditorForm } from "@/components/CreditorForm";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Table, TableHead, TableHeader, TableRow, TableCell, TableBody } from "@/components/ui/table";
import { ConfirmForm } from "@/components/ConfirmForm";
import { deleteCreditor } from "@/actions/creditors";
import { ListSearch } from "@/components/ListSearch";

interface Creditor {
  accNo?: string;
  AccNo?: string;
  companyName?: string;
  CompanyName?: string;
  currencyCode?: string;
  CurrencyCode?: string;
}

export default async function CreditorsPage() {
  let creditors: Creditor[] = [];
  let apiError: string | null = null;
  try {
    creditors = await fetchAllPages<Creditor>(autocount, "/creditor/listing", { activeOnly: false });
  } catch (e) {
    apiError = friendly(e);
  }
  const { creditTerms, currencies } = await getInUseLookups();

  return (
    <>
      <div className="flex items-center justify-between mb-5">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Creditors <span className="text-slate-400 text-sm font-normal">· Suppliers</span>
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {creditors.length} record{creditors.length === 1 ? "" : "s"} · AP sub-ledger
          </p>
        </div>
        <CreditorForm
          mode="create"
          trigger={<Button size="sm">+ New Creditor</Button>}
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
        <ListSearch rowClass="creditor-row" placeholder="Search by code or name…" />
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
            <TableBody>
              {creditors.length === 0 && (
                <TableRow>
                  <TableCell colSpan={4} className="text-center text-slate-500 text-sm py-12">
                    No creditors yet.
                  </TableCell>
                </TableRow>
              )}
              {creditors.map((c) => {
                const accNo = c.accNo || c.AccNo || "";
                const companyName = c.companyName || c.CompanyName || "";
                const currency = c.currencyCode || c.CurrencyCode || "";
                return (
                  <TableRow key={accNo} className="creditor-row" data-search={`${accNo} ${companyName}`.toLowerCase()}>
                    <TableCell className="font-mono text-xs text-slate-700">{accNo}</TableCell>
                    <TableCell className="text-slate-900 font-medium">{companyName}</TableCell>
                    <TableCell className="text-slate-600">{currency}</TableCell>
                    <TableCell className="text-right whitespace-nowrap space-x-1">
                      <CreditorForm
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
                        action={deleteCreditor.bind(null, accNo)}
                        message={`Delete creditor ${accNo}?`}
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
