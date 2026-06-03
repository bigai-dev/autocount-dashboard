import autocount from "./autocount";
import { listData } from "./helpers";

interface Account {
  accNo?: string;
  AccNo?: string;
  description?: string;
  Description?: string;
  parentAccNo?: string | null;
  ParentAccNo?: string | null;
  accType?: string;
  currencyCode?: string;
  [k: string]: unknown;
}

let cache: Account[] | null = null;
let cacheTime = 0;

export async function getAccounts(): Promise<Account[]> {
  const now = Date.now();
  if (cache && now - cacheTime < 5 * 60 * 1000) return cache;
  try {
    const all: Account[] = [];
    let page = 1;
    while (page <= 20) {
      const { data } = await autocount.post("/account/listing", {}, { params: { page } });
      const rows = listData<Account>(data);
      if (!rows.length) break;
      all.push(...rows);
      const totalCount = (data as { totalCount?: number })?.totalCount ?? rows.length;
      if (all.length >= totalCount) break;
      page++;
    }
    cache = all;
    cacheTime = now;
    return all;
  } catch {
    return cache || [];
  }
}

export function isLeafAccount(account: Account, allAccounts: Account[]): boolean {
  const code = account.AccNo || account.accNo;
  if (!code) return false;
  return !allAccounts.some((a) => (a.parentAccNo || a.ParentAccNo) === code);
}

export function getLeafAccounts(accounts: Account[]): Account[] {
  const parentSet = new Set(
    accounts.map((a) => a.parentAccNo || a.ParentAccNo).filter(Boolean) as string[]
  );
  return accounts.filter((a) => {
    const code = a.AccNo || a.accNo;
    return code && !parentSet.has(code);
  });
}

export type { Account };
