import autocount from "./autocount";
import { fetchAllPages } from "./helpers";
import { getAccounts, getLeafAccounts, type Account } from "./accounts";

export interface DebtorOpt { code: string; name: string; creditTerm: string }
export interface LocationOpt { code: string; description: string; isDefault?: boolean }
export interface AccountOpt { code: string; description: string }

interface DebtorRow { accNo?: string; AccNo?: string; companyName?: string; CompanyName?: string; creditTerm?: string; CreditTerm?: string }
interface CreditorRow { accNo?: string; AccNo?: string; companyName?: string; CompanyName?: string; creditTerm?: string; CreditTerm?: string }
interface LocationRow { location?: string; Location?: string; description?: string; Description?: string; isDefault?: boolean }

export async function fetchActiveDebtors(): Promise<DebtorOpt[]> {
  try {
    const rows = await fetchAllPages<DebtorRow>(autocount, "/debtor/listing", { activeOnly: true });
    return rows.map((d) => ({
      code: d.accNo || d.AccNo || "",
      name: d.companyName || d.CompanyName || "",
      creditTerm: d.creditTerm || d.CreditTerm || "C.O.D.",
    }));
  } catch { return []; }
}

export async function fetchActiveCreditors(): Promise<DebtorOpt[]> {
  try {
    const rows = await fetchAllPages<CreditorRow>(autocount, "/creditor/listing", { activeOnly: true });
    return rows.map((c) => ({
      code: c.accNo || c.AccNo || "",
      name: c.companyName || c.CompanyName || "",
      creditTerm: c.creditTerm || c.CreditTerm || "C.O.D.",
    }));
  } catch { return []; }
}

export async function fetchLocations(): Promise<LocationOpt[]> {
  try {
    const rows = await fetchAllPages<LocationRow>(autocount, "/location/listing");
    return rows.map((l) => ({
      code: l.location || l.Location || "",
      description: l.description || l.Description || "",
      isDefault: !!l.isDefault,
    }));
  } catch { return []; }
}

export async function fetchRevenueLeafAccounts(): Promise<AccountOpt[]> {
  const all = await getAccounts();
  const leaves = getLeafAccounts(all);
  const filterToRevenue = (a: Account) => /^5\d{2}-/.test(a.AccNo || a.accNo || "");
  const revenue = leaves.filter(filterToRevenue);
  const list = revenue.length ? revenue : leaves;
  return list.map((a) => ({
    code: a.AccNo || a.accNo || "",
    description: a.Description || a.description || "",
  }));
}

export async function fetchAllLeafAccounts(): Promise<AccountOpt[]> {
  const all = await getAccounts();
  return getLeafAccounts(all).map((a) => ({
    code: a.AccNo || a.accNo || "",
    description: a.Description || a.description || "",
  }));
}
