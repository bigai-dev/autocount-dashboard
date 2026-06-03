// AutoCount has no listing endpoints for credit terms or currencies, so we
// derive the valid set by reading what existing debtors/creditors actually use.
// This guarantees only values that exist in the user's master data are offered.

import autocount from "./autocount";
import { fetchAllPages } from "./helpers";

interface PartyRow {
  creditTerm?: string;
  CreditTerm?: string;
  currencyCode?: string;
  CurrencyCode?: string;
}

interface InUseLookups {
  creditTerms: string[];
  currencies: string[];
}

let cache: InUseLookups | null = null;
let cacheTime = 0;
const TTL_MS = 5 * 60 * 1000;

export async function getInUseLookups(): Promise<InUseLookups> {
  if (cache && Date.now() - cacheTime < TTL_MS) return cache;

  const fetchSafe = async (path: string, params: Record<string, unknown> = {}) => {
    try { return await fetchAllPages<PartyRow>(autocount, path, params); }
    catch { return [] as PartyRow[]; }
  };

  const [debtors, creditors] = await Promise.all([
    fetchSafe("/debtor/listing", { activeOnly: false }),
    fetchSafe("/creditor/listing", { activeOnly: false }),
  ]);
  const all = [...debtors, ...creditors];
  const creditTerms = Array.from(new Set(
    all.map((r) => r.creditTerm || r.CreditTerm).filter((v): v is string => !!v && v.trim().length > 0)
  )).sort();
  const currencies = Array.from(new Set(
    all.map((r) => r.currencyCode || r.CurrencyCode).filter((v): v is string => !!v && v.trim().length > 0)
  )).sort();

  // Always include MYR (the home currency) and C.O.D. (universal default) as fallbacks.
  if (!currencies.includes("MYR")) currencies.unshift("MYR");
  if (!creditTerms.includes("C.O.D.")) creditTerms.unshift("C.O.D.");

  cache = { creditTerms, currencies };
  cacheTime = Date.now();
  return cache;
}
