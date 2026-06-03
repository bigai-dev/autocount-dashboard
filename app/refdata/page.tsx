import autocount, { friendly } from "@/lib/autocount";
import { fetchAllPages } from "@/lib/helpers";
import { getAccounts } from "@/lib/accounts";
import { REFDATA, type RefDataSource } from "@/lib/modules";

interface RefRow { [k: string]: unknown }
interface SectionResult extends RefDataSource {
  rows: RefRow[];
  error: string | null;
}

async function fetchSection(s: RefDataSource): Promise<SectionResult> {
  try {
    const rows = await fetchAllPages<RefRow>(autocount, s.listPath);
    return { ...s, rows, error: null };
  } catch (e) {
    return { ...s, rows: [], error: friendly(e) };
  }
}

export default async function RefDataPage() {
  const sections = await Promise.all(REFDATA.map(fetchSection));
  let accounts: { accNo?: string; AccNo?: string; description?: string; Description?: string; accType?: string; AccountType?: string; currencyCode?: string; CurrencyCode?: string; accName?: string }[] = [];
  let accountsError: string | null = null;
  try {
    accounts = await getAccounts();
  } catch (e) {
    accountsError = friendly(e);
  }

  return (
    <>
      <div className="mb-5">
        <h1 className="text-xl font-bold text-slate-900">Reference Data</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Read-only master lists from AutoCount Cloud — useful when filling JSON payloads in other modules.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {sections.map((s) => (
          <div key={s.key} className="bg-white rounded-lg border border-slate-200 shadow-card overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h2 className="font-semibold text-slate-900 text-sm">{s.title}</h2>
                <code className="text-[10px] text-slate-500">{s.listPath}</code>
              </div>
              <span className="text-xs text-slate-500">{s.rows.length} rows</span>
            </div>
            {s.error && <div className="px-4 py-3 text-xs text-red-700 bg-red-50">Error: {s.error}</div>}
            <div className="overflow-x-auto max-h-72">
              <table className="min-w-full text-xs">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    {s.columns.map((c) => (
                      <th key={c} className="px-3 py-2 text-left font-medium uppercase tracking-wide text-[10px]">
                        {c}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {!s.rows.length && !s.error && (
                    <tr>
                      <td colSpan={s.columns.length} className="px-3 py-6 text-center text-slate-400">No records</td>
                    </tr>
                  )}
                  {s.rows.map((row, i) => (
                    <tr key={i} className="border-b border-slate-100 hover:bg-slate-50">
                      {s.columns.map((c) => (
                        <td key={c} className="px-3 py-1.5 text-slate-700">
                          {row[c] != null ? String(row[c]) : ""}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))}

        <div className="bg-white rounded-lg border border-slate-200 shadow-card overflow-hidden lg:col-span-2">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h2 className="font-semibold text-slate-900 text-sm">Chart of Accounts</h2>
              <code className="text-[10px] text-slate-500">/account/listing</code>
            </div>
            <span className="text-xs text-slate-500">{accounts.length} accounts</span>
          </div>
          {accountsError && <div className="px-4 py-3 text-xs text-red-700 bg-red-50">Error: {accountsError}</div>}
          <div className="overflow-x-auto max-h-96">
            <table className="min-w-full text-xs">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 sticky top-0">
                <tr>
                  <th className="px-3 py-2 text-left font-medium uppercase tracking-wide text-[10px]">Acc No</th>
                  <th className="px-3 py-2 text-left font-medium uppercase tracking-wide text-[10px]">Description</th>
                  <th className="px-3 py-2 text-left font-medium uppercase tracking-wide text-[10px]">Type</th>
                  <th className="px-3 py-2 text-left font-medium uppercase tracking-wide text-[10px]">Currency</th>
                </tr>
              </thead>
              <tbody>
                {accounts.map((a, i) => (
                  <tr key={i} className="border-b border-slate-100 hover:bg-slate-50">
                    <td className="px-3 py-1.5 font-mono text-slate-700">{a.accNo || a.AccNo || ""}</td>
                    <td className="px-3 py-1.5 text-slate-700">{a.description || a.Description || a.accName || ""}</td>
                    <td className="px-3 py-1.5 text-slate-500">{a.accType || a.AccountType || ""}</td>
                    <td className="px-3 py-1.5 text-slate-500">{a.currencyCode || a.CurrencyCode || ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </>
  );
}
